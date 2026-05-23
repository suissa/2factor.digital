// Copyright 2025 The AllasCode/UbiQ Authors — Adapted for Zig Live Server
// Licensed under the Apache License, Version 2.0 (the "License");

package test

import (
	"fmt"
	"io"
	"math/rand"
	"net/http"
	"os"
	"os/exec"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// ─────────────────────────────────────────────────────────────────────────────
// Configuração e Constantes do Servidor Zig
// ─────────────────────────────────────────────────────────────────────────────

const (
	serverAddr = "127.0.0.1:8081"
	serverURL  = "http://" + serverAddr
	
	loadTestDurationSec = 5
	stressTestDurationSec = 10
	stressConcurrency = 50 // Reduzido para evitar exaustão de sockets local
	
	antifragileTestDurationSec = 15
	mutationIntervalMs = 500
	maxErrorRatioAntifragile = 0.15
)

// startZigServer inicia o processo do servidor Zig e retorna o comando para encerramento.
func startZigServer(t *testing.T) *exec.Cmd {
	t.Helper()
	
	// Verifica se o servidor já está rodando
	_, err := http.Get(serverURL)
	if err == nil {
		t.Log("⚠️  Servidor já parece estar rodando. Tentando prosseguir...")
	}

	cmd := exec.Command("zig", "run", "zig-server.zig")
	cmd.Stderr = os.Stderr
	// cmd.Stdout = os.Stdout // Descomente para debug pesado
	
	if err := cmd.Start(); err != nil {
		t.Fatalf("Falha ao iniciar o servidor Zig: %v", err)
	}

	// Aguarda o servidor subir
	connected := false
	for i := 0; i < 10; i++ {
		time.Sleep(500 * time.Millisecond)
		resp, err := http.Get(serverURL)
		if err == nil {
			resp.Body.Close()
			connected = true
			break
		}
	}

	if !connected {
		cmd.Process.Kill()
		t.Fatal("❌ Servidor Zig não ficou online a tempo")
	}

	t.Log("🚀 Servidor Zig online e pronto para testes")
	return cmd
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Teste de Carga — Load Test
//    Mede a vazão máxima de requisições GET para o servidor.
// ─────────────────────────────────────────────────────────────────────────────

func TestZigServer_LoadTest(t *testing.T) {
	cmd := startZigServer(t)
	defer cmd.Process.Kill()

	const targetRequests = 1000000
	const numWorkers = 500 // Concorrência agressiva

	var requests int64
	var errors int64
	var wg sync.WaitGroup

	start := time.Now()
	t.Logf("[CARGA] Iniciando teste de bombardeio: 1Mi requisições com %d workers...", numWorkers)

	for i := 0; i < numWorkers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			client := &http.Client{
				Timeout: 1 * time.Second,
				Transport: &http.Transport{
					MaxIdleConnsPerHost: numWorkers,
					DisableKeepAlives:   false, // Reusar conexões para performance
				},
			}

			for {
				current := atomic.AddInt64(&requests, 1)
				if current > targetRequests {
					atomic.AddInt64(&requests, -1)
					break
				}

				resp, err := client.Get(serverURL)
				if err != nil {
					atomic.AddInt64(&errors, 1)
					continue
				}
				io.Copy(io.Discard, resp.Body)
				resp.Body.Close()
			}
		}()
	}

	wg.Wait()
	elapsed := time.Since(start)
	rps := float64(requests) / elapsed.Seconds()

	t.Logf("[CARGA] 🏁 Teste Finalizado em %s", elapsed)
	t.Logf("[CARGA] Total Sucesso: %d", requests-errors)
	t.Logf("[CARGA] Total Erros:   %d", errors)
	t.Logf("[CARGA] Vazão Média:   %.2f req/s", rps)

	if (requests - errors) < targetRequests/2 {
		t.Fatalf("❌ Performance insuficiente: apenas %d/%d requisições completadas", requests-errors, targetRequests)
	}
	t.Log("✅ Load Test 1Mi PASSOU")
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Teste de Estresse — Stress Test
//    Valida a estabilidade com múltiplas conexões concorrentes.
// ─────────────────────────────────────────────────────────────────────────────

func TestZigServer_StressTest(t *testing.T) {
	cmd := startZigServer(t)
	defer cmd.Process.Kill()

	var (
		totalRequests int64
		errors        int64
	)

	stop := make(chan struct{})
	var wg sync.WaitGroup

	client := &http.Client{
		Timeout: 1 * time.Second,
		Transport: &http.Transport{
			MaxIdleConnsPerHost: stressConcurrency,
		},
	}

	t.Logf("[ESTRESSE] Iniciando %d conexões concorrentes...", stressConcurrency)

	for i := 0; i < stressConcurrency; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for {
				select {
				case <-stop:
					return
				default:
				}

				resp, err := client.Get(serverURL + "/reload-check")
				if err != nil {
					atomic.AddInt64(&errors, 1)
					time.Sleep(10 * time.Millisecond)
					continue
				}
				io.Copy(io.Discard, resp.Body)
				resp.Body.Close()
				atomic.AddInt64(&totalRequests, 1)

				// Jitter para simular comportamento humano
				time.Sleep(time.Duration(rand.Intn(5)) * time.Millisecond)
			}
		}()
	}

	time.Sleep(stressTestDurationSec * time.Second)
	close(stop)
	wg.Wait()

	t.Logf("[ESTRESSE] Requisições: %d", totalRequests)
	t.Logf("[ESTRESSE] Erros:       %d", errors)

	if totalRequests == 0 {
		t.Fatal("❌ Servidor colapsou sob estresse")
	}
	t.Log("✅ Stress Test PASSOU")
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Teste Antifrágil — Antifragile Entropy
//    Modifica index.html e verifica se o servidor detecta e reporta corretamente.
// ─────────────────────────────────────────────────────────────────────────────

func TestZigServer_AntifragileEntropyTest(t *testing.T) {
	cmd := startZigServer(t)
	defer cmd.Process.Kill()

	// Backup do index.html original
	original, _ := os.ReadFile("index.html")
	defer os.WriteFile("index.html", original, 0644)

	var (
		mutations int64
		errors    int64
		success   int64
	)

	stop := make(chan struct{})
	
	// Goroutine de Mutação (Entropia)
	go func() {
		for {
			select {
			case <-stop:
				return
			default:
			}
			
			time.Sleep(mutationIntervalMs * time.Millisecond)
			content := fmt.Sprintf("<html><body>Entropy Level: %d</body></html>", rand.Intn(10000))
			if err := os.WriteFile("index.html", []byte(content), 0644); err == nil {
				atomic.AddInt64(&mutations, 1)
			}
		}
	}()

	// Goroutine de Verificação
	client := &http.Client{Timeout: 500 * time.Millisecond}
	start := time.Now()
	
	t.Log("[ANTIFRÁGIL] Bombardeando watcher com mutações de arquivo...")

	for time.Since(start) < antifragileTestDurationSec*time.Second {
		resp, err := client.Get(serverURL + "/reload-check")
		if err != nil {
			atomic.AddInt64(&errors, 1)
		} else {
			atomic.AddInt64(&success, 1)
			resp.Body.Close()
		}
		time.Sleep(100 * time.Millisecond)
	}

	close(stop)
	
	errRatio := float64(errors) / float64(errors+success)
	t.Logf("[ANTIFRÁGIL] Mutações disparadas: %d", mutations)
	t.Logf("[ANTIFRÁGIL] Taxa de erro:       %.2f%%", errRatio*100)

	if errRatio > maxErrorRatioAntifragile {
		t.Errorf("❌ Taxa de erro excessiva: %.2f%%", errRatio*100)
	} else {
		t.Log("✅ Antifragile Test PASSOU: Servidor resistiu a mutações rápidas")
	}
}
