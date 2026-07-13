# Use Node.js Alpine for a lightweight, secure container
FROM node:alpine

# Set working directory
WORKDIR /app

# Copy all application files
COPY . .

# Expose port 8080 (our server port)
EXPOSE 8080

# Start the Node.js server
CMD ["node", "server.js"]
