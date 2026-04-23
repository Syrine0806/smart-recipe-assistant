require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs     = require('fs');
const path   = require('path');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const SEED_USERS = [
  { username: 'Admin',       email: 'admin@smartrecipe.com', password: 'admin123',    role: 'admin' },
  { username: 'Chef Mario',  email: 'mario@chef.com',        password: 'password123', role: 'user'  },
  { username: 'Julia Child', email: 'julia@chef.com',        password: 'password123', role: 'user'  },
  { username: 'Demo User',   email: 'demo@example.com',      password: 'demo123',     role: 'user'  },
];

async function run() {
  // Clear tables in dependency order
  await prisma.mealPlanItem.deleteMany();
  await prisma.mealPlan.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.review.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.user.deleteMany();

  // Reset sequences BEFORE inserts so IDs start from 1
  await prisma.$executeRaw`ALTER SEQUENCE users_id_seq RESTART WITH 1`;
  await prisma.$executeRaw`ALTER SEQUENCE recipes_id_seq RESTART WITH 1`;
  await prisma.$executeRaw`ALTER SEQUENCE reviews_id_seq RESTART WITH 1`;
  await prisma.$executeRaw`ALTER SEQUENCE meal_plans_id_seq RESTART WITH 1`;
  await prisma.$executeRaw`ALTER SEQUENCE meal_plan_items_id_seq RESTART WITH 1`;
  await prisma.$executeRaw`ALTER SEQUENCE favorites_id_seq RESTART WITH 1`;
  console.log('Tables cleared, sequences reset.');

  // Seed users
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
  for (const u of SEED_USERS) {
    const hash = await bcrypt.hash(u.password, rounds);
    await prisma.user.create({
      data: { username: u.username, email: u.email, password: hash, role: u.role },
    });
  }
  console.log(`Seeded ${SEED_USERS.length} users.`);

  // Seed recipes
  const recipes = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'data', 'recipes.json'), 'utf8')
  );

  for (const r of recipes) {
    await prisma.recipe.create({
      data: {
        title:         r.title,
        description:   r.description,
        ingredients:   r.ingredients,
        instructions:  r.instructions,
        cookTime:      r.cookTime,
        prepTime:      r.prepTime,
        servings:      r.servings,
        difficulty:    r.difficulty,
        category:      r.category,
        image:         r.image,
        calories:      r.calories,
        rating:        r.rating,
        tags:          r.tags,
        nutritionInfo: r.nutritionInfo,
      },
    });
  }
  console.log(`Seeded ${recipes.length} recipes.`);

  console.log('Database seeded successfully.');
}

run()
  .catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
