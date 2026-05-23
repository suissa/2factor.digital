Feature: End-to-End, Integration, and Security Onboarding Flow

  Scenario: Successful E2E Onboarding Flow
    Given the User UI is on the "whatsapp" step
    And the backend database is clean
    When the user enters phone number "+5511999990000"
    And clicks the "Send code" button
    Then the UI displays a valid OTP code and expires duration
    And the user enters the correct OTP code
    And clicks the "Validate" button
    Then the UI transitions to the "passkey" step
    When the user clicks the "Register passkey" button
    Then the UI transitions to the "profile" step
    And the UI displays the phone number "+5511999990000"
    And the UI displays active Passkey status
    And the UI displays the OAuth2.1 access and refresh tokens

  Scenario: Security OTP Code Expiration Verification
    Given the User UI is on the "whatsapp" step
    And the user has requested an OTP code for phone "+5511999991111"
    When 61 seconds pass
    And the user attempts to validate the expired OTP code
    Then the system rejects the verification with error "Código expirado."
    And the UI remains on the "whatsapp" step

  Scenario: Security Passkey Ingestion Without Validated OTP
    Given the User UI is on the "passkey" step
    When a malicious client attempts to register a passkey for "+5511999992222" without validated OTP
    Then the backend rejects the registration with error "Valide o código antes de registrar uma passkey."
    And the system prevents OAuth token ingestion for "+5511999992222"
