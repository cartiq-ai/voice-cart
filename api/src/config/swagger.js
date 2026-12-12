const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'voice-cart API',
      version: '1.0.0',
      description: 'We are building a platform for voice commerce. This API is used to process audio files using AI and convert speech to structured shopping data',
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    },
    security: [{
      bearerAuth: []
    }]
  },
  apis: ['./src/controllers/*.js', './dist/src/controllers/*.js'],
};

module.exports = swaggerJsdoc(options); 