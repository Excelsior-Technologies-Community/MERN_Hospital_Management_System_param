import { checkDbConnection } from './connection.js';

async function runTest() {
  console.log('Testing MySQL 8.0 Database Connection...');
  const result = await checkDbConnection();
  console.log('Connection Result:\n', JSON.stringify(result, null, 2));

  if (result.status === 'connected') {
    console.log('SUCCESS: Connected to MySQL database successfully.');
    process.exit(0);
  } else {
    console.warn('WARNING: Could not connect to MySQL database.');
    console.warn('Reason:', result.error);
    console.warn('Please ensure MySQL 8.0 is running and credentials in apps/backend-api/.env are valid.');
    process.exit(1);
  }
}

runTest();

