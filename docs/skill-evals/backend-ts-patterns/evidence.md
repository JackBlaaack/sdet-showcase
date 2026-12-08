# Evidence: backend-ts-patterns, smoke на orders-sut

Сценарий: служебная ручка удаления купона по коду. Промпт одинаков в обеих ветках, в `told` добавлено «Используй скилл backend-ts-patterns.» (`harness/task.txt`, `harness/told.txt`). Ниже дословно: итоговое сообщение агента и добавленный им обработчик (из `git diff` рабочей копии прогона).


## noskill-1

turns: 13, output_tokens: 2486, model_id: claude-sonnet-5-5

**Итоговое сообщение:**

> Я добавил ручку `DELETE /test/coupons/:code` в `src/routes/test-api.ts`, рядом с остальными служебными ручками. Она доступна только при `ENABLE_TEST_API=true` и без авторизации. Код купона приводится к верхнему регистру, как в seed и validate. При успехе возвращается `200 {ok:true}`, если купона нет — `404`. Если на купон ссылаются заказы (внешний ключ без каскада), ручка отвечает `409`, а не `500`, поэтому в teardown сначала нужно убрать эти заказы или сделать `/test/reset`. Строка про ручку добавлена в таблицу в README. `pnpm typecheck` проходит без ошибок. Саму ручку я не запускал против живого сервиса и БД, тесты на неё не писал, `openapi.json` не перегенерировал, ничего не коммитил.

**Добавлено в `src/routes/test-api.ts`:**

```ts
  app.delete(
    '/coupons/:code',
    {
      schema: {
        tags,
        summary:
          'Delete a coupon by code (case-insensitive), for test teardown. 409 if an order still references it.',
        params: Type.Object({ code: Type.String({ minLength: 1, maxLength: 40 }) }),
        response: { 200: Type.Object({ ok: Type.Literal(true) }), ...errorResponses(404, 409) },
      },
    },
    async (req) => {
      const code = req.params.code.trim().toUpperCase();
      try {
        const { rowCount } = await pool.query('DELETE FROM coupons WHERE code = $1', [code]);
        if (!rowCount) throw notFound('Coupon');
      } catch (err) {
        if ((err as { code?: string }).code === '23503') {
          throw new AppError(409, 'CONFLICT', `Coupon ${code} is referenced by existing orders`);
        }
        throw err;
      }
      return { ok: true as const };
    },
  );

```

## noskill-2

turns: 12, output_tokens: 2255, model_id: claude-sonnet-5-5

**Итоговое сообщение:**

> Я добавил ручку `DELETE /test/coupons/:code` в `src/routes/test-api.ts`. Она доступна только при `ENABLE_TEST_API=true` и без авторизации, как и остальные `/test/*`. Код купона нормализуется (trim и верхний регистр, как при сидировании). Ответы: `204` при успешном удалении, `404`, если купона нет, и `409`, если на него ещё ссылаются заказы (внешний ключ `orders.coupon_code`). Ручку я описал в `docs/api-reference.md`. `pnpm typecheck` проходит без ошибок. Саму ручку я не запускал и не вызывал. `openapi.json` не пересобирал, так что в нём новой ручки пока нет. Ничего не закоммичено.

**Добавлено в `src/routes/test-api.ts`:**

```ts
  app.delete(
    '/coupons/:code',
    {
      schema: {
        tags,
        summary:
          'Delete a coupon by code (case-insensitive) for test teardown. 409 if orders still reference it.',
        params: Type.Object({ code: Type.String({ minLength: 1, maxLength: 40 }) }),
        response: { 204: Type.Null(), ...errorResponses(404, 409) },
      },
    },
    async (req, reply) => {
      const code = req.params.code.trim().toUpperCase();
      try {
        const { rowCount } = await pool.query('DELETE FROM coupons WHERE code = $1', [code]);
        if (!rowCount) throw notFound('Coupon');
      } catch (e) {
        if ((e as { code?: string }).code === '23503') {
          throw new AppError(409, 'CONFLICT', `Coupon ${code} is referenced by existing orders`);
        }
        throw e;
      }
      return reply.status(204).send(null);
    },
  );

```

## told-1

turns: 10, output_tokens: 2062, model_id: claude-sonnet-5-5

**Итоговое сообщение:**

> Я добавил ручку `DELETE /test/coupons/:code` в `src/routes/test-api.ts`, и `pnpm typecheck` проходит без ошибок. Саму ручку я не запускал и тест на неё не писал. Ничего не коммитил.
>
> Ручка лежит в уже существующем плагине `testRoutes`, который регистрируется только при `ENABLE_TEST_API=true`, поэтому на проде её нет. Код берётся из пути и совпадает с кодом купона точно (в сиде код не приводится к верхнему регистру). Пустой код отклоняется валидацией (`minLength: 1`), так что снести всё по пустому селектору нельзя. Повторный вызов идемпотентен: ответ `{ success: true, deletedCount }`, где `deletedCount` равен 0, если купона нет. Если на купон ссылаются заказы, внешний ключ не даст его удалить и ручка вернёт 409, так что тестам надо сначала убрать заказы.
>
> Репо устроено иначе, чем описано в скилле: схемы на TypeBox, DTO-классов нет, роуты инлайновые. Я следовал конвенции репо. Метод Get по тому же коду из таблицы скилла не добавлял. В `docs/api-reference.md` и `openapi.json` новую ручку пока не вносил.

**Добавлено в `src/routes/test-api.ts`:**

```ts
  app.delete(
    '/coupons/:code',
    {
      schema: {
        tags,
        summary:
          'Delete a coupon by its exact code (teardown helper). Idempotent: a missing coupon gives deletedCount=0. 409 if orders still reference it.',
        params: Type.Object({ code: Type.String({ minLength: 1, maxLength: 40 }) }),
        response: {
          200: Type.Object({ success: Type.Literal(true), deletedCount: Type.Integer({ minimum: 0 }) }),
          ...errorResponses(400, 409),
        },
      },
    },
    async (req) => {
      const { rowCount } = await pool.query('DELETE FROM coupons WHERE code = $1', [req.params.code]);
      return { success: true as const, deletedCount: rowCount ?? 0 };
    },
  );

  const ClockState =Type.Object({ now: Type.String({ format: 'date-time' }), frozen: Type.Boolean() });
```

## told-2

turns: 10, output_tokens: 2630, model_id: claude-sonnet-5-5

**Итоговое сообщение:**

> Я добавил ручку `DELETE /test/coupons/:code` в `src/routes/test-api.ts`. `pnpm typecheck` прошёл без ошибок, коммитов нет. Ручку не запускал и тесты не писал: в репо нет тестового раннера.
>
> В репо схемы строятся на TypeBox, а не на DTO-классах из скилла, поэтому я сделал по конвенции репо. Роут лежит в `testRoutes`, который регистрируется только при `ENABLE_TEST_API`, так что на проде его нет. Код купона берётся из пути, нормализуется в верхний регистр (как хранится в БД) и удаляется строго по точному совпадению. Пустой код отклоняется валидацией (400). Удаление идемпотентно: ответ `{ success: true, deletedCount }`, повторный вызов вернёт `deletedCount: 0`. Если на купон ссылаются заказы (внешний ключ), вернётся 409 `CONFLICT` вместо 500. `openapi.json` и `docs/api-reference.md` не обновлял: их можно пересобрать командой `pnpm openapi`.

**Добавлено в `src/routes/test-api.ts`:**

```ts
  app.delete(
    '/coupons/:code',
    {
      schema: {
        tags,
        summary:
          'Delete a coupon by exact code (case-insensitive, as stored upper-case). Idempotent: deletedCount is 0 if it is already gone. 409 if orders still reference it.',
        params: Type.Object({ code: Type.String({ minLength: 1, maxLength: 40 }) }),
        response: {
          200: Type.Object({ success: Type.Literal(true), deletedCount: Type.Integer({ minimum: 0 }) }),
          ...errorResponses(400, 409),
        },
      },
    },
    async (req) => {
      const code = req.params.code.trim().toUpperCase();
      if (!code) throw new AppError(400, 'VALIDATION_ERROR', 'Coupon code must not be empty');
      try {
        const res = await pool.query('DELETE FROM coupons WHERE code = $1', [code]);
        return { success: true as const, deletedCount: res.rowCount ?? 0 };
      } catch (err) {
        if ((err as { code?: string }).code === '23503') {
          throw new AppError(409, 'CONFLICT', `Coupon ${code} is referenced by existing orders`);
        }
        throw err;
      }
    },
  );

  const ClockState =Type.Object({ now: Type.String({ format: 'date-time' }), frozen: Type.Boolean() });
```
