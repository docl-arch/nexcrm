FROM node:20-slim

WORKDIR /app

# Install openssl required by Prisma Client
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Copy package descriptors
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code and Prisma configuration
COPY prisma ./prisma
COPY src ./src
COPY tsconfig.json ./
COPY check_users.ts ./

# Generate Prisma Client
RUN npx prisma generate

# Create uploads directory
RUN mkdir -p uploads

# Expose backend port
EXPOSE 3001

CMD ["npm", "start"]
