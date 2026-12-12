###################
# BUILD FOR LOCAL DEVELOPMENT
###################

FROM node:22-alpine As development

ENV HOST 0.0.0.0
WORKDIR /usr/src/app

COPY --chown=node:node package*.json ./
COPY --chown=node:node prisma ./prisma/

RUN npm install
RUN npx prisma generate

COPY --chown=node:node . .

USER node

###################
# BUILD FOR PRODUCTION
###################

FROM node:22-alpine As build

ENV HOST 0.0.0.0
WORKDIR /usr/src/app

ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}

COPY --chown=node:node package*.json ./
COPY --chown=node:node prisma ./prisma/
COPY --chown=node:node public ./public

COPY --chown=node:node --from=development /usr/src/app/node_modules ./node_modules

COPY --chown=node:node . .

RUN npx prisma generate

# Add build step to create dist directory
RUN mkdir -p dist/src && cp -r src/* dist/src/
RUN mkdir -p dist/public && cp -r public/* dist/public/

RUN npm install --only=production && npm cache clean --force

USER node

###################
# PRODUCTION
###################

FROM node:22-alpine As production

ENV NODE_ENV=production
WORKDIR /usr/src/app

# Install PM2 globally
RUN npm install pm2 -g

COPY --chown=node:node --from=build /usr/src/app/node_modules ./node_modules
COPY --chown=node:node --from=build /usr/src/app/dist ./dist
COPY --chown=node:node --from=build /usr/src/app/prisma ./prisma
COPY --chown=node:node --from=build /usr/src/app/public ./public

# Copy PM2 configuration
COPY --chown=node:node ecosystem.config.js .

RUN npm i -g prisma

EXPOSE 3000

# Run database migrations and start PM2
CMD ["sh", "-c", "prisma migrate deploy && pm2-runtime ecosystem.config.js"]