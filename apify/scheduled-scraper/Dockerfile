# Use the official Apify base image
FROM apify/actor-node-puppeteer-chrome:18

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . ./

# Run the actor
CMD npm start