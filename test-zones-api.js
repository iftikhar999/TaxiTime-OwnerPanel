// Test script to verify zones API is working properly
const API_BASE_URL = 'http://localhost:3000/api';

async function testZonesAPI() {
    try {
        console.log('🔍 Testing zones API...');

        // Try to get zones without token first
        try {
            const response = await fetch(`${API_BASE_URL}/owner/zones`);
            console.log('No token response status:', response.status);
            const data = await response.json();
            console.log('No token response:', data);
        } catch (e) {
            console.log('No token error:', e.message);
        }

        // Let's see what tokens might be stored
        console.log('LocalStorage ownerToken:', localStorage.getItem('ownerToken'));

        // Try with a fake token to see the auth flow
        try {
            const response = await fetch(`${API_BASE_URL}/owner/zones`, {
                headers: {
                    'Authorization': 'Bearer fake-token',
                    'Content-Type': 'application/json'
                }
            });
            console.log('Fake token response status:', response.status);
            const data = await response.json();
            console.log('Fake token response:', data);
        } catch (e) {
            console.log('Fake token error:', e.message);
        }

    } catch (error) {
        console.error('Test error:', error);
    }
}

// Run the test
testZonesAPI();