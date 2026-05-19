// Export all user data to see what's in MongoDB
require('dotenv').config();
const mongoose = require('mongoose');

async function exportUsers() {
    try {
        console.log('🔍 Connecting to MongoDB...\n');
        const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
        await mongoose.connect(mongoUri);
        console.log('✅ Connected!\n');

        const db = mongoose.connection.db;

        // List ALL collections
        console.log('📊 ALL COLLECTIONS IN YOUR DATABASE:');
        console.log('=====================================\n');
        const collections = await db.listCollections().toArray();
        
        for (const col of collections) {
            const count = await db.collection(col.name).countDocuments();
            console.log(`📁 ${col.name}`);
            console.log(`   Documents: ${count}`);
            console.log('');
        }

        // Check specifically for user-related collections
        console.log('\n🔍 SEARCHING FOR USER DATA...\n');
        
        const userCollectionNames = ['users', 'user', 'Users', 'User'];
        
        for (const collName of userCollectionNames) {
            try {
                const exists = collections.some(c => c.name === collName);
                if (exists) {
                    const count = await db.collection(collName).countDocuments();
                    console.log(`✅ Found: "${collName}" with ${count} documents`);
                    
                    if (count > 0) {
                        console.log(`\n📋 Data in "${collName}":\n`);
                        const docs = await db.collection(collName).find({}).toArray();
                        docs.forEach((doc, index) => {
                            console.log(`User ${index + 1}:`);
                            console.log(JSON.stringify(doc, null, 2));
                            console.log('\n---\n');
                        });
                    }
                }
            } catch (err) {
                // Collection doesn't exist
            }
        }

        // Also check the User model's collection name
        const User = require('./models/User');
        console.log(`\n🔧 User Model Configuration:`);
        console.log(`   Model name: ${User.modelName}`);
        console.log(`   Collection name: ${User.collection.name}`);
        
        const modelCount = await User.countDocuments();
        console.log(`   Documents via model: ${modelCount}\n`);

        if (modelCount > 0) {
            console.log('📋 Users via Mongoose Model:\n');
            const users = await User.find({});
            users.forEach((user, index) => {
                console.log(`User ${index + 1}:`);
                console.log(`   Email: ${user.email}`);
                console.log(`   Name: ${user.displayName}`);
                console.log(`   UID: ${user.uid}`);
                console.log(`   Provider: ${user.provider}`);
                console.log(`   Created: ${user.createdAt}`);
                console.log('');
            });
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('🔌 Disconnected from MongoDB');
    }
}

exportUsers();
