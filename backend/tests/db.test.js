const db = require('../src/db');

afterAll(() => db.end());

test('connects to PostgreSQL', async () => {
  const { rows } = await db.query('SELECT 1 AS ok');
  expect(rows).toEqual([{ ok: 1 }]);
});
