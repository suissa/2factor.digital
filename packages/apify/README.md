# @purecore/apify

Express interface wrapper to ensure consistent API design patterns across @purecore projects.

## How it works

It provides a fluent interface for setting up routes and middleware while leveraging Express's mature ecosystem.

## How to use

```ts
import Apify from '@purecore/apify';

const app = new Apify();
app.get('/', (req, res) => res.send('Hello World'));
app.listen(3000);
```
