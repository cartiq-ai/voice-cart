const express = require('express');
const swaggerUi = require('swagger-ui-express');
const redoc = require('redoc-express');
const specs = require('./config/swagger');
require('dotenv').config();
const agentController = require('./controllers/agentController');
const errorHandler = require('./middleware/errorHandler');
const responseTime = require('./middleware/responseTime');
const meilisearchService = require('./services/meilisearchService');
const authRoutes = require('./controllers/authController');
const authenticateJWT = require('./middleware/auth');
const catalogController = require('./controllers/catalogController');
const taskController = require('./controllers/taskController');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));
app.use(responseTime);

// Swagger setup
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// Redoc setup
app.use('/redoc', redoc({
    title: 'voice-cart API Documentation',
    specUrl: '/api-docs.json',
    redocOptions: {
        theme: {
            colors: {
                primary: {
                    main: '#3f51b5'
                }
            }
        }
    }
}));

// Expose OpenAPI spec as JSON (needed for Redoc)
app.get('/api-docs.json', (req, res) => {
    res.json(specs);
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/catalog', authenticateJWT, catalogController);
app.use('/api/task',authenticateJWT, taskController);
app.use('/api/agent', authenticateJWT, agentController);

// Error handling middleware (should be last)
app.use(errorHandler);

// Test MeiliSearch connection before initializing
async function initializeMeiliSearch() {
  const isConnected = await meilisearchService.testMeiliSearchConnection();
  
  if (isConnected) {
    try {
      await meilisearchService.createIndexIfNotExists();
      console.log('MeiliSearch index initialized successfully');
    } catch (error) {
      console.error('Failed to initialize MeiliSearch index:', error);
    }
  } else {
    console.error('Skipping MeiliSearch initialization due to connection failure');
  }
}

initializeMeiliSearch();

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

module.exports = app; 