const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

class AuthService {
  constructor() {
    this.JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
    this.TOKEN_EXPIRY = '30d';
  }

  async validateApiKey(apiKey) {
    const key = await prisma.apiKey.findFirst({
      where: {
        key: apiKey,
        isActive: true
      },
      include: {
        user: true
      }
    });
    return key;
  }

  generateToken(apiKey, userId) {
    return jwt.sign({ apiKey, userId }, this.JWT_SECRET, {
      expiresIn: this.TOKEN_EXPIRY
    });
  }

  verifyToken(token) {
    try {
      return jwt.verify(token, this.JWT_SECRET);
    } catch (error) {
      return null;
    }
  }

  async createUser(email, name) {
    return prisma.user.create({
      data: {
        email,
        name
      }
    });
  }

  async createApiKey(userId, name) {
    const key = this.generateApiKey();
    return prisma.apiKey.create({
      data: {
        key,
        name,
        userId
      }
    });
  }

  generateApiKey() {
    return require('crypto').randomBytes(32).toString('hex');
  }
}

module.exports = new AuthService(); 