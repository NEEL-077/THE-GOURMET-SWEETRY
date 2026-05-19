const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Log connection attempt
        console.log('Attempting to connect to MongoDB...');
        
        const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://thegourmetsweetry:thegourmetsweetry124@cluster0.xyix35f.mongodb.net/gourmet_sweetry?retryWrites=true&w=majority&appName=Cluster0';
        
        const conn = await mongoose.connect(mongoURI, {
            serverSelectionTimeoutMS: 10000,
            socketTimeoutMS: 45000,
            bufferCommands: false,
            maxPoolSize: 10
        });
        
        console.log('\x1b[32m%s\x1b[0m', 'YES - MongoDB Connected Successfully! ✅');
        console.log('Connected to:', conn.connection.host);
        console.log('Database:', conn.connection.name);
        return conn;
    } catch (error) {
        console.log('\x1b[31m%s\x1b[0m', 'NO - MongoDB Connection Failed! ❌');
        console.error('Error:', error.message);
        
        // More specific error messages
        if (error.message.includes('IP')) {
            console.log('\x1b[33m%s\x1b[0m', '💡 Solution: Add your current IP address to MongoDB Atlas whitelist');
            console.log('   1. Go to MongoDB Atlas Dashboard');
            console.log('   2. Navigate to Network Access');
            console.log('   3. Add your current IP or use 0.0.0.0/0 for all IPs (development only)');
        }
        
        throw error;
    }
};

module.exports = connectDB;
