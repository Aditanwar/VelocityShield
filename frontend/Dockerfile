FROM node:22-alpine

WORKDIR /app

# Copy dependency mappings
COPY package*.json ./

# Install packages
RUN npm install --legacy-peer-deps

# Copy codebase
COPY . .

EXPOSE 3001

# Start Vite dev server binding on all interfaces
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3001"]
