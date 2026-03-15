const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;
const DATA_FILE = path.join(__dirname, 'data.json');

// =====================================================
// মিডলওয়্যার
// =====================================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// =====================================================
// ডাটা ফাইল ইনিশিয়ালাইজ (যদি না থাকে)
// =====================================================
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
    console.log('✅ data.json ফাইল তৈরি করা হয়েছে');
}

// =====================================================
// ডাটা read/write ফাংশন
// =====================================================
function readData() {
    try {
        const rawData = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(rawData);
    } catch (error) {
        console.error('Error reading data:', error);
        return [];
    }
}

function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing data:', error);
        return false;
    }
}

// =====================================================
// হোম রুট
// =====================================================
app.get('/', (req, res) => {
    const data = readData();
    res.json({
        name: 'Form API with JSON Storage',
        version: '1.0.0',
        totalSubmissions: data.length,
        endpoints: {
            'POST /api/form': 'নতুন ফর্ম ডাটা জমা দিন',
            'GET /api/form': 'সব ডাটা দেখুন',
            'GET /api/form/:id': 'নির্দিষ্ট আইডির ডাটা দেখুন',
            'GET /api/stats': 'পরিসংখ্যান দেখুন'
        }
    });
});

// =====================================================
// ফর্ম ডাটা জমা দেওয়া (POST)
// =====================================================
app.post('/api/form', (req, res) => {
    try {
        const formData = req.body;
        
        if (!formData || Object.keys(formData).length === 0) {
            return res.status(400).json({
                success: false,
                error: 'কোনো ডাটা পাঠানো হয়নি'
            });
        }

        // ইউজার এজেন্ট ও আইপি যোগ করুন
        formData._metadata = {
            userAgent: req.headers['user-agent'] || 'unknown',
            ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
            receivedAt: new Date().toISOString()
        };

        // ইউনিক আইডি ও টাইমস্ট্যাম্প তৈরি
        const id = 'form_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
        const timestamp = new Date().toLocaleString('bn-BD', { 
            timeZone: 'Asia/Dhaka',
            hour12: false 
        });

        const newEntry = {
            id: id,
            timestamp: timestamp,
            data: formData
        };

        // ডাটা সংরক্ষণ
        const allData = readData();
        allData.push(newEntry);
        
        if (writeData(allData)) {
            console.log(`✅ নতুন ডাটা সংরক্ষিত: ${id} (মোট: ${allData.length})`);
            res.json({
                success: true,
                id: id,
                message: 'ফর্ম ডাটা সংরক্ষিত হয়েছে',
                totalEntries: allData.length
            });
        } else {
            throw new Error('ডাটা সংরক্ষণে সমস্যা');
        }

    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({
            success: false,
            error: 'সার্ভার ত্রুটি',
            message: error.message
        });
    }
});

// =====================================================
// সব ডাটা দেখা (GET)
// =====================================================
app.get('/api/form', (req, res) => {
    try {
        const allData = readData();
        
        // নতুন ডাটা আগে দেখান
        allData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        
        res.json(allData);
    } catch (error) {
        res.status(500).json({ error: 'ডাটা পড়তে সমস্যা' });
    }
});

// =====================================================
// নির্দিষ্ট আইডির ডাটা দেখা (GET by ID)
// =====================================================
app.get('/api/form/:id', (req, res) => {
    try {
        const id = req.params.id;
        const allData = readData();
        const entry = allData.find(item => item.id === id);
        
        if (!entry) {
            return res.status(404).json({ error: 'ডাটা পাওয়া যায়নি' });
        }
        
        res.json(entry);
    } catch (error) {
        res.status(500).json({ error: 'ডাটা পড়তে সমস্যা' });
    }
});

// =====================================================
// পরিসংখ্যান (GET /api/stats)
// =====================================================
app.get('/api/stats', (req, res) => {
    try {
        const allData = readData();
        
        res.json({
            totalEntries: allData.length,
            lastEntry: allData.length > 0 ? allData[allData.length - 1].timestamp : null,
            fileInfo: {
                path: DATA_FILE,
                size: fs.existsSync(DATA_FILE) ? fs.statSync(DATA_FILE).size + ' bytes' : 'N/A'
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'পরিসংখ্যান তৈরি করতে সমস্যা' });
    }
});

// =====================================================
// সার্ভার চালু
// =====================================================
app.listen(PORT, '0.0.0.0', () => {
    console.log('\n' + '='.repeat(50));
    console.log('✅ FORM API RUNNING');
    console.log('='.repeat(50));
    console.log(`📍 লোকাল: http://localhost:${PORT}`);
    console.log(`📍 ডাটা ফাইল: ${DATA_FILE}`);
    console.log(`📊 মোট এন্ট্রি: ${readData().length}`);
    console.log('='.repeat(50));
    console.log('📌 এন্ডপয়েন্ট:');
    console.log(`   POST /api/form     - নতুন ডাটা জমা`);
    console.log(`   GET  /api/form     - সব ডাটা দেখুন`);
    console.log(`   GET  /api/form/:id - নির্দিষ্ট ডাটা`);
    console.log(`   GET  /api/stats    - পরিসংখ্যান`);
    console.log('='.repeat(50));
});