const dotenv = require('dotenv');
const path = require('path');

// Load secret values from backend/.env into process.env
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = require('./app');
const { testConnection } = require('./config/db');

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  const dbStatus = await testConnection();
  if (dbStatus.ok) {
    console.log('✅ Connected to MySQL database:', process.env.DB_NAME || 'shopsphere_db');
  } else {
    console.warn('⚠️  MySQL not connected yet:', dbStatus.error);
    console.warn('   (We will configure MySQL & run schema.sql in Step 3.)');
  }

  app.listen(PORT, () => {
    console.log(`🚀 ShopSphere API running at http://localhost:${PORT}`);
    console.log(`🩺 Health check: http://localhost:${PORT}/api/health`);
  });
}

startServer();
