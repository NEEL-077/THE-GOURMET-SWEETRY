// Script to verify user collection and create test data
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

async function verifyUserCollection() {
    try {
        console.log('🔍 Connecting to MongoDB...');
        const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
        if (!mongoUri) {
            throw new Error('MongoDB URI not found in environment variables');
        }
        await mongoose.connect(mongoUri);
        console.log('✅ Connected to MongoDB\n');

        // Check if users collection exists
        const collections = await mongoose.connection.db.listCollections().toArray();
        const userCollectionExists = collections.some(col => col.name === 'users');
        
        console.log('📊 Collections in database:');
        collections.forEach(col => {
            console.log(`   - ${col.name}`);
        });
        console.log('');

        if (!userCollectionExists) {
            console.log('⚠️  Users collection does not exist yet');
            console.log('   It will be created when the first user is added\n');
        }

        // Count existing users
        const userCount = await User.countDocuments();
        console.log(`👥 Total users in collection: ${userCount}\n`);

        if (userCount > 0) {
            console.log('📋 Existing users:');
            const users = await User.find().select('uid email displayName provider createdAt').limit(10);
            users.forEach(user => {
                console.log(`   - ${user.email} (${user.displayName || 'No name'}) - ${user.provider}`);
                console.log(`     UID: ${user.uid}`);
                console.log(`     Created: ${user.createdAt}`);
                console.log('');
            });
        }

        // Create a test user if none exist
        if (userCount === 0) {
            console.log('🔧 Creating test user...');
            const testUser = new User({
                uid: 'test-firebase-uid-' + Date.now(),
                email: 'testuser@gourmet.com',
                displayName: 'Test User',
                provider: 'email',
                isEmailVerified: false
            });
            
            await testUser.save();
            console.log('✅ Test user created successfully!');
            console.log(`   Email: ${testUser.email}`);
            console.log(`   UID: ${testUser.uid}\n`);
        }

        console.log('✨ Verification complete!');
        console.log('\n📝 Next steps:');
        console.log('   1. Go to http://localhost:5000/auth.html');
        console.log('   2. Sign up or login with Firebase');
        console.log('   3. Check your MongoDB cluster - user will appear automatically');
        console.log('   4. Or visit http://localhost:5000/test-user-api to test the API\n');

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await mongoose.connection.close();
        console.log('🔌 Disconnected from MongoDB');
    }
}

verifyUserCollection();
