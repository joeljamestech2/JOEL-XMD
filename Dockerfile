FROM quay.io/qasimtech/mega-md:latest

WORKDIR /root/mega-md

# Install dependencies from the repository root
COPY package.json package-lock.json ./
RUN npm install

# Copy the complete bot source
COPY . .

EXPOSE 5000

CMD ["npm", "run", "start:optimized"]
