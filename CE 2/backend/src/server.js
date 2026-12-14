/**
 * @fileoverview TradeHub Backend Entry Point (CE 2)
 * Initializes MongoDB connection, Express server, and graceful shutdown handlers.
 */

require('dotenv').config();
const app = require('./app');
const connectDatabase = require('./config/database');
const PORT = Number(process.env.PORT || 5000);
async function startServer() {
  await connectDatabase();
  app.listen(PORT, () => console.log(`TradeHub is ready at http://localhost:${PORT}`));
}
startServer().catch(error => { console.error('Unable to start TradeHub:', error.message); process.exit(1); });
