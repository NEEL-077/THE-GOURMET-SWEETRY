require('dotenv').config();

// Prevent unhandled errors from crashing the server
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception (non-fatal):', err.message);
});
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Rejection (non-fatal):', reason);
});

const express = require('express');
const connectDB = require('./config/db');
const multer = require('multer');
const path = require('path');
const Sweet = require('./models/Sweet');
const fs = require('fs');
const Order = require('./models/Order');
const HelpRequest = require('./models/HelpRequest');
const Advertisement = require('./models/Advertisement');
const Newsletter = require('./models/Newsletter');
const User = require('./models/User');
const session = require('express-session');
const { sendHelpRequestEmail } = require('./services/mailService');
const fsPromises = require('fs').promises;
const WebSocket = require('ws');
const axios = require('axios');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const app = express();
const wss = new WebSocket.Server({ port: 8080 });

// Configure nodemailer
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

function hashPassword(password, salt = null) {
    const passwordSalt = salt || crypto.randomBytes(16).toString('hex');
    const passwordHash = crypto.scryptSync(password, passwordSalt, 64).toString('hex');
    return { passwordHash, passwordSalt };
}

function verifyPassword(password, storedHash, storedSalt) {
    if (!storedHash || !storedSalt) {
        return false;
    }

    const hash = crypto.scryptSync(password, storedSalt, 64).toString('hex');
    const computedBuffer = Buffer.from(hash, 'hex');
    const storedBuffer = Buffer.from(storedHash, 'hex');

    if (computedBuffer.length !== storedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(computedBuffer, storedBuffer);
}

function sanitizeUser(user) {
    return {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        phoneNumber: user.phoneNumber,
        provider: user.provider,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
        addresses: user.addresses,
        preferences: user.preferences
    };
}

// Update the server startup code
const startServer = async (retries = 0) => {
    const maxRetries = 3;
    const ports = [5000, 5001, 5002, 5003]; // Alternative ports
    
    try {
        const PORT = process.env.PORT || ports[retries];
        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        server.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                console.log(`Port ${PORT} is busy, trying next port...`);
                if (retries < maxRetries) {
                    server.close();
                    startServer(retries + 1);
                } else {
                    console.error('No available ports found after maximum retries');
                    process.exit(1);
                }
            } else {
                console.error('Server error:', error);
                process.exit(1);
            }
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
};

// Update MongoDB connection code
connectDB()
    .then(() => {
        console.log('MongoDB connected successfully');
        startServer();
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB:', err);
        console.log('Starting server without MongoDB connection...');
        startServer();
    });

app.use(express.json());
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE');
    next();
});

// Configure multer for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, 'public', 'uploads'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        console.log('File upload attempt:', {
            originalname: file.originalname,
            mimetype: file.mimetype,
            fieldname: file.fieldname
        });
        
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const allowedMimeTypes = /image\/(jpeg|jpg|png|gif|webp)/;
        
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedMimeTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            cb(null, true);
        } else {
            console.log('File rejected:', {
                extension: path.extname(file.originalname).toLowerCase(),
                mimetype: file.mimetype,
                extensionMatch: extname,
                mimetypeMatch: mimetype
            });
            cb(new Error(`Only image files are allowed. Received: ${file.mimetype}`));
        }
    }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.use(express.static('public'));
app.use('/js', express.static(path.join(__dirname, 'public/js')));

// Configure session middleware with more secure settings
app.use(session({
    secret: 'your-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Add auth check endpoint
app.get('/admin-auth-check', (req, res) => {
    if (req.session && req.session.isAdminAuthenticated) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false });
    }
});

// Update admin authentication middleware
const adminAuth = (req, res, next) => {
    if (req.session && req.session.isAdminAuthenticated) {
        next();
    } else {
        res.redirect('/admin-login');
    }
};

// Update admin routes
app.get('/admin-login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

app.post('/admin-auth', express.json(), (req, res) => {
    const { adminId, adminPass } = req.body;
    if (adminId === 'admin' && adminPass === 'admin@#123') {
        req.session.isAdminAuthenticated = true;
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
});

app.get('/admin', adminAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/admin-logout', (req, res) => {
    req.session.destroy();
    res.redirect('/admin-login');
});

// Get all sweets
app.get('/api/sweets', async (req, res) => {
    try {
        const sweets = await Sweet.find().sort({ createdAt: -1 });
        res.json({ success: true, data: sweets });
    } catch (error) {
        console.error('Error fetching sweets:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Get single sweet by ID
app.get('/api/sweets/:id', async (req, res) => {
    try {
        const sweet = await Sweet.findById(req.params.id);
        if (!sweet) {
            return res.status(404).json({ success: false, error: 'Sweet not found' });
        }
        res.json({ success: true, data: sweet });
    } catch (error) {
        console.error('Error fetching sweet:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/sweets', adminAuth, (req, res) => {
    upload.single('image')(req, res, async (err) => {
        if (err) {
            console.error('Multer error:', err);
            return res.status(400).json({ success: false, error: err.message });
        }

        try {
            if (!req.file) {
                return res.status(400).json({ success: false, error: 'No Image file Uploaded' });
            }

            if (!req.body.name || !req.body.description || !req.body.price || !req.body.category) {
                return res.status(400).json({ success: false, error: 'All Fields are Required' });
            }

            const newSweet = new Sweet({
                name: req.body.name,
                description: req.body.description,
                price: req.body.price,
                unit: req.body.unit || 'piece',
                category: req.body.category,
                image: `/uploads/${req.file.filename}`,
                discount: {
                    percentage: req.body.discountPercentage || 0,
                    isActive: req.body.discountActive === 'true'
                }
            });

            const sweet = await newSweet.save();
            res.status(200).json({ success: true, data: sweet });
        } catch (error) {
            console.error('Error saving sweet:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });
});

// Update the discount endpoint to handle errors better
app.put('/api/sweets/:id/discount', adminAuth, async (req, res) => {
    try {
        const discountPercentage = Number(req.body.percentage);
        const isActive = Boolean(req.body.isActive);

        if (isNaN(discountPercentage) || discountPercentage < 0 || discountPercentage > 100) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid discount percentage' 
            });
        }

        const updatedSweet = await Sweet.findByIdAndUpdate(
            req.params.id,
            { 
                discount: { 
                    percentage: discountPercentage, 
                    isActive: isActive 
                } 
            },
            { new: true }
        );

        if (!updatedSweet) {
            return res.status(404).json({ 
                success: false, 
                error: 'Sweet not found' 
            });
        }

        res.json({ success: true, data: updatedSweet });

    } catch (error) {
        console.error('Discount update error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Delete sweet
app.delete('/api/sweets/:id', adminAuth, async (req, res) => {
    try {
        const sweet = await Sweet.findByIdAndDelete(req.params.id);
        
        if (!sweet) {
            return res.status(404).json({ 
                success: false, 
                error: 'Sweet not found' 
            });
        }

        // Optionally delete the image file
        if (sweet.image) {
            const imagePath = path.join(__dirname, 'public', sweet.image);
            fs.unlink(imagePath, (err) => {
                if (err) console.error('Error deleting image:', err);
            });
        }

        res.json({ success: true, message: 'Sweet deleted successfully' });

    } catch (error) {
        console.error('Delete sweet error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Add new rating update endpoint
app.put('/api/sweets/:id/rate', async (req, res) => {
    try {
        const { userId, rating } = req.body;
        const sweetId = req.params.id;

        if (!rating || rating < 1 || rating > 5) {
            return res.status(400).json({ success: false, error: 'Invalid rating' });
        }

        const sweet = await Sweet.findById(sweetId);
        if (!sweet) {
            return res.status(404).json({ success: false, error: 'Sweet not found' });
        }

        // Check if user already rated
        const existingVote = sweet.ratings.votes.find(v => v.userId === userId);
        if (existingVote) {
            existingVote.rating = rating;
            existingVote.date = new Date();
        } else {
            sweet.ratings.votes.push({ userId, rating });
        }

        // Update average rating
        const totalRating = sweet.ratings.votes.reduce((sum, vote) => sum + vote.rating, 0);
        sweet.ratings.average = totalRating / sweet.ratings.votes.length;
        sweet.ratings.count = sweet.ratings.votes.length;

        await sweet.save();
        res.json({ success: true, data: sweet });

    } catch (error) {
        console.error('Rating update error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Update order endpoint
app.post('/api/orders', async (req, res) => {
    try {
        const orderData = req.body;
        
        // Find user by UID if provided
        let userRef = null;
        if (orderData.userId) {
            const user = await User.findOne({ uid: orderData.userId });
            if (user) {
                userRef = user._id;
                // Add order to user's orders array
                user.orders.push(null); // Will be updated after order is saved
            }
        }
        
        // Create new order
        const newOrder = new Order({
            ...orderData,
            user: userRef,
            orderDate: new Date(),
            status: orderData.paymentMethod === 'cod' ? 'pending' : 'confirmed'
        });

        const savedOrder = await newOrder.save();
        
        // Update user's orders array with the actual order ID
        if (userRef) {
            await User.findByIdAndUpdate(userRef, {
                $push: { orders: savedOrder._id }
            });
        }
        
        res.status(201).json({
            success: true,
            data: savedOrder
        });
    } catch (error) {
        console.error('Order creation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

app.get('/api/orders', async (req, res) => {
    try {
        const status = req.query.status;
        const userId = req.query.userId;
        let query = {};
        
        if (userId) {
            query.userId = userId;
        }
        
        if (status === 'active') {
            // Exclude delivered orders from active orders
            query.status = { $nin: ['delivered', 'DELIVERED'] };
        } else if (status === 'delivered' || status === 'DELIVERED') {
            // Show only delivered orders
            query.status = { $in: ['delivered', 'DELIVERED'] };
        }
        
        const orders = await Order.find(query)
            .sort({ orderDate: -1 })
            .catch(err => {
                console.error('Database query error:', err);
                throw new Error('Failed to fetch orders');
            });

        res.json(orders);
    } catch (error) {
        console.error('Error in /api/orders:', error);
        res.status(500).json({ 
            error: error.message || 'Internal server error',
            success: false
        });
    }
});

// Update order status endpoint with email notification
app.put('/api/orders/:orderId/status', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { status } = req.body;
        
        const order = await Order.findById(orderId);
        if (!order) {
            return res.status(404).json({ success: false, error: 'Order not found' });
        }

        order.status = status;
        await order.save();

        // Send email notification
        if (order.customerDetails?.email) {
            let emailSubject = 'ORDER STATUS UPDATE - THE GOURMET SWEETRY';
            let emailText = '';

            switch (status) {
                case 'processing':
                    emailText = 'YOUR ORDER IN IN PROCESS, HAPPY CUSTOMER BY THE GOURMRT.';
                    break;
                case 'shipped':
                    emailText = 'YOUR ORDER HAS BEEN SHIPPED, HAPPY CUSTOMER BY THE GOURMRT.';
                    break;
                case 'delivered':
                    emailText = 'YOUR ORDER HAS BEEN DELIVERED, HAPPY CUSTOMER BY THE GOURMRT.';
                    break;
            }

            if (emailText) {
                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: order.customerDetails.email,
                    subject: emailSubject,
                    text: emailText,
                    html: `
                        <div style="padding: 20px; background-color: #f8f9fa; border-radius: 10px;">
                            <h2 style="color: #ff4757;">The Gourmet Sweetry</h2>
                            <p style="font-size: 16px; color: #2d3436;">${emailText}</p>
                            <p style="margin-top: 20px;">Order ID: ${order.orderId}</p>
                            <hr style="border-color: #dfe6e9;">
                            <p style="font-size: 14px; color: #636e72;">Thank you for shopping with us!</p>
                        </div>
                    `
                });
            }
        }

        res.json({ 
            success: true, 
            message: 'Order status updated successfully'
        });
    } catch (error) {
        console.error('Error updating order status:', error);
        res.status(500).json({ success: false, error: 'Failed to update order status' });
    }
});

app.delete('/api/orders/:id', async (req, res) => {
    try {
        await Order.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Order deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Update order tracking endpoint
app.get('/api/orders/:id', async (req, res) => {
    try {
        const trackingId = req.params.id;
        
        // Get current date and 7 days ago date
        const currentDate = new Date();
        const sevenDaysAgo = new Date(currentDate.getTime() - (7 * 24 * 60 * 60 * 1000));

        // Find order by either order ID or payment ID
        const order = await Order.findOne({
            $or: [
                { orderId: trackingId },
                { paymentId: trackingId }
            ]
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                error: 'Order not found'
            });
        }

        // Check if order is within 7 days
        if (order.orderDate < sevenDaysAgo) {
            return res.status(400).json({
                success: false,
                error: 'Tracking expired'
            });
        }

        res.json({
            success: true,
            order: {
                orderId: order.orderId,
                paymentId: order.paymentId,
                orderDate: order.orderDate,
                status: order.status || 'pending',
                paymentMethod: order.paymentMethod,
                validUntil: new Date(order.orderDate.getTime() + (7 * 24 * 60 * 60 * 1000))
            }
        });

    } catch (error) {
        console.error('Error fetching order:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch order details'
        });
    }
});

app.get('/api/sweets', async (req, res) => {
    try {
        const sweets = await Sweet.find({});
        res.json(sweets);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/sweets/:id', adminAuth, async (req, res) => {
    try {
        // Find the sweet first to get the image path
        const sweet = await Sweet.findById(req.params.id);
        if (!sweet) {
            return res.status(404).json({ error: 'Sweet not found' });
        }

        // Remove the image file
        const imagePath = path.join(__dirname, 'public', sweet.image);
        if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
        }

        // Delete from database
        await Sweet.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Sweet deleted successfully' });
    } catch (error) {
        console.error('Error deleting sweet:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/auth', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'auth.html'));
});

app.get('/html/auth.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'auth.html'));
});

// Add new route for tracking page
app.get('/tracking', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'tracking.html'));
});

app.get('/html/tracking.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'tracking.html'));
});

// Update routes for About and Contact pages
app.get('/about.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

app.get('/html/about.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

app.get('/contact.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

app.get('/html/contact.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

// Add new route for favorites page
app.get('/favorites.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'favorites.html'));
});

app.get('/html/favorites.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'favorites.html'));
});

// Add new route for cart page
app.get('/cart.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'cart.html'));
});

app.get('/html/cart.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'cart.html'));
});

// Add new route for offers page
app.get('/offers', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'offers.html'));
});

app.get('/html/offers.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'offers.html'));
});

// Add new route for offers page
app.get('/offers-page', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'offers-page.html'));
});

// Test user API page
app.get('/test-user-api', (req, res) => {
    res.sendFile(path.join(__dirname, 'test-user-api.html'));
});

// View users page
app.get('/view-users', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'view-users.html'));
});

// Create help requests directory if it doesn't exist
const helpRequestsDir = path.join(__dirname, 'data');
const helpRequestsFile = path.join(helpRequestsDir, 'help-requests.json');

async function initializeHelpRequests() {
    try {
        await fs.promises.mkdir(helpRequestsDir, { recursive: true });
        try {
            await fs.promises.access(helpRequestsFile);
        } catch {
            await fs.promises.writeFile(helpRequestsFile, '[]');
        }
    } catch (error) {
        console.error('Error initializing help requests:', error);
    }
}

initializeHelpRequests();

// Update help request endpoint
app.post('/api/help-request', async (req, res) => {
    console.log('Received help request at:', new Date().toISOString());
    console.log('Request body:', req.body);

    try {
        const helpData = {
            ...req.body,
            timestamp: new Date().toISOString()
        };
        
        // Validate required fields
        if (!helpData.name || !helpData.email || !helpData.message) {
            console.error('Missing required fields in help request');
            throw new Error('Name, email, and message are required');
        }

        // First try to send email
        console.log('Attempting to send email...');
        const emailResult = await sendHelpRequestEmail(helpData);
        console.log('Email send result:', emailResult);

        if (!emailResult.success) {
            throw new Error(emailResult.error || 'Failed to send email');
        }

        // Then save to JSON file
        try {
            console.log('Saving help request to file...');
            const helpRequestsFile = path.join(__dirname, 'data', 'help-requests.json');
            let existingRequests = [];
            
            if (fs.existsSync(helpRequestsFile)) {
                existingRequests = JSON.parse(await fsPromises.readFile(helpRequestsFile, 'utf8'));
            }
            
            existingRequests.push(helpData);
            await fsPromises.writeFile(helpRequestsFile, JSON.stringify(existingRequests, null, 2));
            console.log('Help request saved to file successfully');
        } catch (fileError) {
            console.error('Error saving to file:', fileError);
            // Continue even if file save fails
        }

        res.json({ 
            success: true, 
            message: 'Help request received and email sent successfully',
            emailId: emailResult.messageId
        });
    } catch (error) {
        console.error('Help request error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message || 'Failed to process help request' 
        });
    }
});

// Get help requests endpoint - Remove adminAuth middleware temporarily for testing
app.get('/api/help-requests', async (req, res) => {
    try {
        const requests = await HelpRequest.find().sort({ createdAt: -1 });
        console.log('Retrieved help requests:', requests);
        res.json(requests);
    } catch (error) {
        console.error('Error fetching help requests:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch help requests' });
    }
});

// Update help request status endpoint
app.put('/api/help-requests/:id/status', async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const updatedRequest = await HelpRequest.findByIdAndUpdate(
            id,
            { status },
            { new: true }
        );

        if (!updatedRequest) {
            return res.status(404).json({
                success: false,
                error: 'Help request not found'
            });
        }

        res.json({
            success: true,
            data: updatedRequest
        });

    } catch (error) {
        console.error('Error updating help request:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update help request'
        });
    }
});

// Add response endpoint
app.post('/api/help-requests/:id/respond', async (req, res) => {
    try {
        const { id } = req.params;
        const { response } = req.body;

        const helpRequest = await HelpRequest.findByIdAndUpdate(
            id,
            {
                response,
                responseDate: new Date(),
                status: 'resolved'
            },
            { new: true }
        );

        if (!helpRequest) {
            return res.status(404).json({
                success: false,
                error: 'Help request not found'
            });
        }

        res.json({
            success: true,
            data: helpRequest
        });

    } catch (error) {
        console.error('Error updating help request:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update help request'
        });
    }
});

// Add endpoint to delete help request
app.delete('/api/help-requests/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await HelpRequest.findByIdAndDelete(id);
        
        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Help request not found'
            });
        }

        res.json({
            success: true,
            message: 'Help request deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting help request:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete help request'
        });
    }
});

// Add endpoint for refund processing
app.post('/api/refund/:orderId', async (req, res) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId });
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        // Add your refund logic here based on payment gateway
        // For Razorpay, you would call their refund API

        order.status = 'refunded';
        await order.save();

        res.json({ success: true, message: 'Refund processed successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update advertisement routes with better error handling
app.get('/api/advertisements', async (req, res) => {
    try {
        const now = new Date();
        
        // Find and delete expired advertisements
        await Advertisement.deleteMany({ validUntil: { $lt: now } });

        // Get remaining active advertisements
        const advertisements = await Advertisement.find({ 
            validUntil: { $gte: now },
            isActive: true 
        });

        res.json({ success: true, data: advertisements });
    } catch (error) {
        console.error('Error fetching advertisements:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch advertisements'
        });
    }
});

app.post('/api/advertisements', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'Image is required' });
        }

        const advertisement = new Advertisement({
            title: req.body.title,
            description: req.body.description,
            originalPrice: req.body.originalPrice,
            offerPrice: req.body.offerPrice,
            validUntil: req.body.validUntil,
            image: req.file.filename // Save just the filename
        });

        await advertisement.save();
        res.json({ success: true, data: advertisement });
    } catch (error) {
        console.error('Error creating advertisement:', error);
        res.status(500).json({ success: false, error: 'Failed to create advertisement' });
    }
});

app.delete('/api/advertisements/:id', adminAuth, async (req, res) => {
    try {
        const ad = await Advertisement.findById(req.params.id);
        if (!ad) {
            return res.status(404).json({ success: false, error: 'Advertisement not found' });
        }

        const imagePath = path.join(__dirname, 'public', ad.image);
        if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
        }

        await Advertisement.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Advertisement deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Add error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});


// ==================== AUTH ENDPOINTS ====================

app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ success: false, error: 'Name, email and password are required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        let user = await User.findOne({ email: normalizedEmail });

        if (user && user.passwordHash) {
            return res.status(400).json({ success: false, error: 'Email is already registered. Please login.' });
        }

        const { passwordHash, passwordSalt } = hashPassword(password);

        if (user) {
            user.displayName = name;
            user.passwordHash = passwordHash;
            user.passwordSalt = passwordSalt;
            user.provider = 'email';
            user.isEmailVerified = false;
            user.lastLoginAt = new Date();
            await user.save();
        } else {
            user = new User({
                uid: normalizedEmail,
                email: normalizedEmail,
                displayName: name,
                provider: 'email',
                passwordHash,
                passwordSalt,
                isEmailVerified: false,
                lastLoginAt: new Date()
            });
            await user.save();
        }

        return res.status(201).json({ success: true, data: sanitizeUser(user) });
    } catch (error) {
        console.error('Register error:', error);
        return res.status(500).json({ success: false, error: 'Failed to register user' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email and password are required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });

        if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
            return res.status(401).json({ success: false, error: 'Invalid email or password' });
        }

        user.lastLoginAt = new Date();
        await user.save();

        return res.json({ success: true, data: sanitizeUser(user) });
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ success: false, error: 'Login failed' });
    }
});

app.post('/api/auth/request-password-reset', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ success: false, error: 'Email is required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });

        if (!user) {
            return res.status(400).json({ success: false, error: 'No account found with that email address' });
        }

        const token = crypto.randomBytes(20).toString('hex');
        user.passwordResetToken = token;
        user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
        await user.save();

        const origin = req.get('origin') || `${req.protocol}://${req.get('host')}`;
        const resetLink = `${origin}/auth.html?resetToken=${encodeURIComponent(token)}&email=${encodeURIComponent(normalizedEmail)}`;

        await transporter.sendMail({
            from: `The Gourmet Sweetry <${process.env.EMAIL_USER}>`,
            to: normalizedEmail,
            subject: 'Reset your password',
            html: `
                <p>Hello,</p>
                <p>We received a request to reset your password for your Gourmet Sweetry account.</p>
                <p><a href="${resetLink}">Click here to reset your password</a></p>
                <p>If you did not request this password reset, you can safely ignore this email.</p>
                <p>Thanks,<br/>The Gourmet Sweetry Team</p>
            `
        });

        return res.json({ success: true, message: 'Password reset email sent. Please check your inbox.' });
    } catch (error) {
        console.error('Request password reset error:', error);
        return res.status(500).json({ success: false, error: 'Unable to send password reset email' });
    }
});

app.post('/api/auth/reset-password', async (req, res) => {
    try {
        const { email, token, password } = req.body;

        if (!email || !token || !password) {
            return res.status(400).json({ success: false, error: 'Email, token, and new password are required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({
            email: normalizedEmail,
            passwordResetToken: token,
            passwordResetExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ success: false, error: 'Invalid or expired password reset token' });
        }

        const { passwordHash, passwordSalt } = hashPassword(password);
        user.passwordHash = passwordHash;
        user.passwordSalt = passwordSalt;
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        user.lastLoginAt = new Date();
        await user.save();

        return res.json({ success: true, message: 'Your password has been reset. Please login.' });
    } catch (error) {
        console.error('Reset password error:', error);
        return res.status(500).json({ success: false, error: 'Unable to reset password' });
    }
});


// ==================== USER MANAGEMENT ENDPOINTS ====================

// Create or update user
app.post('/api/users', async (req, res) => {
    try {
        const { uid, email, displayName, photoURL, phoneNumber, provider, isEmailVerified } = req.body;

        if (!uid || !email) {
            return res.status(400).json({
                success: false,
                error: 'UID and email are required'
            });
        }

        // Check if user exists
        let user = await User.findOne({ uid });

        if (user) {
            // Update existing user
            user.displayName = displayName || user.displayName;
            user.photoURL = photoURL || user.photoURL;
            user.phoneNumber = phoneNumber || user.phoneNumber;
            user.isEmailVerified = isEmailVerified !== undefined ? isEmailVerified : user.isEmailVerified;
            user.lastLoginAt = new Date();
            await user.save();

            return res.json({
                success: true,
                message: 'User updated successfully',
                data: user
            });
        }

        // Create new user
        user = new User({
            uid,
            email,
            displayName,
            photoURL,
            phoneNumber,
            provider: provider === 'apple' ? 'apple' : 'email',
            isEmailVerified: isEmailVerified || false
        });

        await user.save();

        res.status(201).json({
            success: true,
            message: 'User created successfully',
            data: user
        });

    } catch (error) {
        console.error('User creation/update error:', error);
        
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                error: 'User with this email or UID already exists'
            });
        }
        
        res.status(500).json({
            success: false,
            error: 'Failed to create/update user'
        });
    }
});

// Get user by UID
app.get('/api/users/:uid', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid })
            .populate('orders')
            .populate('favorites');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        res.json({
            success: true,
            data: user
        });

    } catch (error) {
        console.error('Error fetching user:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch user'
        });
    }
});

// Update user profile
app.put('/api/users/:uid', async (req, res) => {
    try {
        const { displayName, phoneNumber, photoURL, preferences } = req.body;

        const updateData = {
            displayName,
            phoneNumber,
            photoURL
        };

        if (preferences && typeof preferences === 'object') {
            updateData.preferences = {
                newsletter: preferences.newsletter ?? true,
                notifications: preferences.notifications ?? true
            };
        }

        const user = await User.findOneAndUpdate(
            { uid: req.params.uid },
            updateData,
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: user
        });

    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update profile'
        });
    }
});

// Add address to user
app.post('/api/users/:uid/addresses', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        const newAddress = req.body;
        
        // If this is set as default, unset other defaults
        if (newAddress.isDefault) {
            user.addresses.forEach(addr => addr.isDefault = false);
        }

        user.addresses.push(newAddress);
        await user.save();

        res.json({
            success: true,
            message: 'Address added successfully',
            data: user
        });

    } catch (error) {
        console.error('Error adding address:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to add address'
        });
    }
});

// Update address
app.put('/api/users/:uid/addresses/:addressId', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        const address = user.addresses.id(req.params.addressId);
        
        if (!address) {
            return res.status(404).json({
                success: false,
                error: 'Address not found'
            });
        }

        // If setting as default, unset other defaults
        if (req.body.isDefault) {
            user.addresses.forEach(addr => addr.isDefault = false);
        }

        Object.assign(address, req.body);
        await user.save();

        res.json({
            success: true,
            message: 'Address updated successfully',
            data: user
        });

    } catch (error) {
        console.error('Error updating address:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update address'
        });
    }
});

// Delete address
app.delete('/api/users/:uid/addresses/:addressId', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        user.addresses.pull(req.params.addressId);
        await user.save();

        res.json({
            success: true,
            message: 'Address deleted successfully',
            data: user
        });

    } catch (error) {
        console.error('Error deleting address:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete address'
        });
    }
});

// Add to favorites
app.post('/api/users/:uid/favorites/:sweetId', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        // Check if already in favorites
        if (user.favorites.includes(req.params.sweetId)) {
            return res.status(400).json({
                success: false,
                error: 'Item already in favorites'
            });
        }

        user.favorites.push(req.params.sweetId);
        await user.save();

        res.json({
            success: true,
            message: 'Added to favorites',
            data: user.favorites
        });

    } catch (error) {
        console.error('Error adding to favorites:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to add to favorites'
        });
    }
});

// Remove from favorites
app.delete('/api/users/:uid/favorites/:sweetId', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        user.favorites.pull(req.params.sweetId);
        await user.save();

        res.json({
            success: true,
            message: 'Removed from favorites',
            data: user.favorites
        });

    } catch (error) {
        console.error('Error removing from favorites:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to remove from favorites'
        });
    }
});

// Get user favorites with full sweet details
app.get('/api/users/:uid/favorites', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid })
            .populate('favorites');

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        res.json({
            success: true,
            data: user.favorites
        });

    } catch (error) {
        console.error('Error fetching favorites:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch favorites'
        });
    }
});

// Update user preferences
app.put('/api/users/:uid/preferences', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        user.preferences = {
            ...user.preferences,
            ...req.body
        };

        await user.save();

        res.json({
            success: true,
            message: 'Preferences updated successfully',
            data: user.preferences
        });

    } catch (error) {
        console.error('Error updating preferences:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update preferences'
        });
    }
});

// Get all users (admin only)
app.get('/api/users', adminAuth, async (req, res) => {
    try {
        const users = await User.find()
            .select('-__v')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: users.length,
            data: users
        });

    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch users'
        });
    }
});

// Get all users (public - for viewing)
app.get('/api/users-public', async (req, res) => {
    try {
        const users = await User.find()
            .select('-__v')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: users.length,
            data: users
        });

    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch users'
        });
    }
});

// Delete user (admin only)
app.delete('/api/users/:uid', adminAuth, async (req, res) => {
    try {
        const user = await User.findOneAndDelete({ uid: req.params.uid });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        res.json({
            success: true,
            message: 'User deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting user:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete user'
        });
    }
});

// ==================== NEWSLETTER ENDPOINTS ====================

// Newsletter subscription endpoint
app.post('/api/newsletter/subscribe', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                error: 'Email is required'
            });
        }

        // Check if email already exists
        const existingSubscriber = await Newsletter.findOne({ email });
        
        if (existingSubscriber) {
            if (existingSubscriber.isActive) {
                return res.status(400).json({
                    success: false,
                    error: 'This email is already subscribed to our newsletter'
                });
            } else {
                // Reactivate subscription
                existingSubscriber.isActive = true;
                existingSubscriber.subscribedAt = new Date();
                await existingSubscriber.save();
                
                // Send welcome back email
                await transporter.sendMail({
                    from: '"The Gourmet Sweetry" <the.gourmet.sweetry.tgs@gmail.com>',
                    to: email,
                    subject: 'Welcome Back to The Gourmet Sweetry Newsletter! 🍰',
                    html: `
                        <div style="font-family: 'Cinzel', serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #fff5e6 0%, #ffffff 100%);">
                            <div style="text-align: center; padding: 30px; background: white; border-radius: 10px; box-shadow: 0 4px 15px rgba(0,0,0,0.1);">
                                <h1 style="color: #B8860B; font-size: 32px; margin-bottom: 10px; letter-spacing: 2px;">THE GOURMET SWEETRY</h1>
                                <p style="color: #8B6914; font-size: 14px; letter-spacing: 1px; margin-bottom: 30px;">SWEETS & SAVOURIES</p>
                                
                                <h2 style="color: #2f3542; font-size: 24px; margin-bottom: 20px;">Welcome Back! 🎉</h2>
                                
                                <p style="color: #57606f; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                                    We're thrilled to have you back! You've successfully resubscribed to our newsletter.
                                </p>
                                
                                <p style="color: #57606f; font-size: 16px; line-height: 1.6; margin-bottom: 30px;">
                                    Get ready to receive exclusive offers, new product launches, and sweet updates directly to your inbox!
                                </p>
                                
                                <div style="background: linear-gradient(135deg, #DAA520 0%, #B8860B 50%, #8B6914 100%); padding: 20px; border-radius: 8px; margin: 30px 0;">
                                    <p style="color: white; font-size: 18px; margin: 0; font-weight: bold;">🎁 Special Welcome Offer</p>
                                    <p style="color: white; font-size: 24px; margin: 10px 0; font-weight: bold;">10% OFF</p>
                                    <p style="color: white; font-size: 14px; margin: 0;">On your next purchase!</p>
                                </div>
                                
                                <a href="http://localhost:5000" style="display: inline-block; background: #B8860B; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; font-size: 16px; font-weight: bold; margin-top: 20px;">
                                    SHOP NOW
                                </a>
                                
                                <p style="color: #a4b0be; font-size: 12px; margin-top: 30px;">
                                    You're receiving this email because you subscribed to The Gourmet Sweetry newsletter.
                                </p>
                            </div>
                        </div>
                    `
                });
                
                return res.json({
                    success: true,
                    message: 'Welcome back! Your subscription has been reactivated.'
                });
            }
        }

        // Create new subscriber
        const newSubscriber = new Newsletter({ email });
        await newSubscriber.save();

        // Send welcome email
        await transporter.sendMail({
            from: '"The Gourmet Sweetry" <the.gourmet.sweetry.tgs@gmail.com>',
            to: email,
            subject: 'Welcome to The Gourmet Sweetry Newsletter! 🍰',
            html: `
                <div style="font-family: 'Cinzel', serif; max-width: 600px; margin: 0 auto; padding: 20px; background: linear-gradient(135deg, #fff5e6 0%, #ffffff 100%);">
                    <div style="text-align: center; padding: 30px; background: white; border-radius: 10px; box-shadow: 0 4px 15px rgba(0,0,0,0.1);">
                        <h1 style="color: #B8860B; font-size: 32px; margin-bottom: 10px; letter-spacing: 2px;">THE GOURMET SWEETRY</h1>
                        <p style="color: #8B6914; font-size: 14px; letter-spacing: 1px; margin-bottom: 30px;">SWEETS & SAVOURIES</p>
                        
                        <h2 style="color: #2f3542; font-size: 24px; margin-bottom: 20px;">Thank You for Subscribing! 🎉</h2>
                        
                        <p style="color: #57606f; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
                            Welcome to The Gourmet Sweetry family! We're excited to share our delicious journey with you.
                        </p>
                        
                        <p style="color: #57606f; font-size: 16px; line-height: 1.6; margin-bottom: 30px;">
                            You'll be the first to know about:
                        </p>
                        
                        <div style="text-align: left; max-width: 400px; margin: 0 auto 30px;">
                            <p style="color: #57606f; font-size: 14px; margin: 10px 0;">✨ Exclusive offers and discounts</p>
                            <p style="color: #57606f; font-size: 14px; margin: 10px 0;">🍰 New product launches</p>
                            <p style="color: #57606f; font-size: 14px; margin: 10px 0;">🎁 Special seasonal treats</p>
                            <p style="color: #57606f; font-size: 14px; margin: 10px 0;">📰 Sweet stories and recipes</p>
                        </div>
                        
                        <div style="background: linear-gradient(135deg, #DAA520 0%, #B8860B 50%, #8B6914 100%); padding: 20px; border-radius: 8px; margin: 30px 0;">
                            <p style="color: white; font-size: 18px; margin: 0; font-weight: bold;">🎁 Welcome Gift</p>
                            <p style="color: white; font-size: 24px; margin: 10px 0; font-weight: bold;">15% OFF</p>
                            <p style="color: white; font-size: 14px; margin: 0;">On your first purchase!</p>
                            <p style="color: white; font-size: 12px; margin: 10px 0 0;">Use code: <strong>WELCOME15</strong></p>
                        </div>
                        
                        <a href="http://localhost:5000" style="display: inline-block; background: #B8860B; color: white; padding: 15px 40px; text-decoration: none; border-radius: 50px; font-size: 16px; font-weight: bold; margin-top: 20px;">
                            START SHOPPING
                        </a>
                        
                        <p style="color: #a4b0be; font-size: 12px; margin-top: 30px;">
                            You're receiving this email because you subscribed to The Gourmet Sweetry newsletter.
                        </p>
                    </div>
                </div>
            `
        });

        res.json({
            success: true,
            message: 'Successfully subscribed to newsletter! Check your email for a welcome gift.'
        });

    } catch (error) {
        console.error('Newsletter subscription error:', error);
        
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                error: 'This email is already subscribed'
            });
        }
        
        res.status(500).json({
            success: false,
            error: 'Failed to subscribe. Please try again later.'
        });
    }
});

// Get all newsletter subscribers (admin only)
app.get('/api/newsletter/subscribers', adminAuth, async (req, res) => {
    try {
        const subscribers = await Newsletter.find({ isActive: true })
            .sort({ subscribedAt: -1 });
        
        res.json({
            success: true,
            count: subscribers.length,
            data: subscribers
        });
    } catch (error) {
        console.error('Error fetching subscribers:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch subscribers'
        });
    }
});

// Unsubscribe from newsletter
app.post('/api/newsletter/unsubscribe', async (req, res) => {
    try {
        const { email } = req.body;

        const subscriber = await Newsletter.findOne({ email });
        
        if (!subscriber) {
            return res.status(404).json({
                success: false,
                error: 'Email not found in our newsletter list'
            });
        }

        subscriber.isActive = false;
        await subscriber.save();

        res.json({
            success: true,
            message: 'Successfully unsubscribed from newsletter'
        });

    } catch (error) {
        console.error('Unsubscribe error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to unsubscribe'
        });
    }
});

// HTML Page Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/auth', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'auth.html'));
});

app.get('/html/auth.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'auth.html'));
});

app.get('/tracking', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'tracking.html'));
});

app.get('/html/tracking.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'tracking.html'));
});

app.get('/about.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

app.get('/html/about.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

app.get('/contact.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

app.get('/html/contact.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contact.html'));
});

app.get('/favorites.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'favorites.html'));
});

app.get('/html/favorites.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'favorites.html'));
});

app.get('/cart.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'cart.html'));
});

app.get('/html/cart.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'cart.html'));
});

app.get('/offers', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'offers.html'));
});

app.get('/html/offers.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'offers.html'));
});

app.get('/test-user-api', (req, res) => {
    res.sendFile(path.join(__dirname, 'test-user-api.html'));
});

app.get('/view-users', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'view-users.html'));
});

// Add error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ success: false, error: err.message });
});
