require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs   = require('fs');
const path = require('path');
const { Pool } = require('pg');
const bcrypt   = require('bcryptjs');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const SEED_USERS = [
  { username: 'Admin',       email: 'admin@smartrecipe.com', password: 'admin123',    role: 'admin' },
  { username: 'Chef Mario',  email: 'mario@chef.com',        password: 'password123', role: 'user'  },
  { username: 'Julia Child', email: 'julia@chef.com',        password: 'password123', role: 'user'  },
  { username: 'Demo User',   email: 'demo@example.com',      password: 'demo123',     role: 'user'  },
];

async function run() {
  const client = await pool.connect();
  try {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await client.query(schema);
    console.log('Schema created.');

    const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
    for (const u of SEED_USERS) {
      const hash = await bcrypt.hash(u.password, rounds);
      await client.query(
        'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4)',
        [u.username, u.email, hash, u.role]
      );
    }
    console.log(`Seeded ${SEED_USERS.length} users.`);

    const recipes = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'data', 'recipes.json'), 'utf8')
    );

    for (const r of recipes) {
      await client.query(
        `INSERT INTO recipes
           (title, description, ingredients, instructions, cook_time, prep_time,
            servings, difficulty, category, image, calories, rating, tags, nutrition_info)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          r.title, r.description, r.ingredients, r.instructions,
          r.cookTime, r.prepTime, r.servings, r.difficulty,
          r.category, r.image, r.calories, r.rating,
          r.tags, JSON.stringify(r.nutritionInfo),
        ]
      );
    }
    console.log(`Seeded ${recipes.length} recipes.`);

    await client.query("SELECT setval('users_id_seq',   (SELECT COALESCE(MAX(id),0) FROM users))");
    await client.query("SELECT setval('recipes_id_seq', (SELECT COALESCE(MAX(id),0) FROM recipes))");
    // Only reset sequences for new tables if they have data (they start empty)
    await client.query("SELECT setval('reviews_id_seq', GREATEST((SELECT COALESCE(MAX(id),0) FROM reviews), 1))");
    await client.query("SELECT setval('meal_plans_id_seq', GREATEST((SELECT COALESCE(MAX(id),0) FROM meal_plans), 1))");
    await client.query("SELECT setval('meal_plan_items_id_seq', GREATEST((SELECT COALESCE(MAX(id),0) FROM meal_plan_items), 1))");
    await client.query("SELECT setval('favorites_id_seq', GREATEST((SELECT COALESCE(MAX(id),0) FROM favorites), 1))");
    console.log('Sequences reset.');

    console.log('Database initialized successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch(err => {
  console.error('Init failed:', err);
  process.exit(1);
});
