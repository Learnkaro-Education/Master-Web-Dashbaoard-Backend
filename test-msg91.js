require('dotenv').config();
const axios = require('axios');
const { MSG91_AUTH_KEY, MSG91_TEMPLATE_ID } = process.env;

const MSG91_URL = 'https://control.msg91.com/api/v5/otp';

async function test() {
  try {
    const response = await axios.post(
      MSG91_URL,
      {},
      {
        headers: {
          authkey: MSG91_AUTH_KEY,
          'Content-Type': 'application/json',
        },
        params: {
          template_id: MSG91_TEMPLATE_ID,
          mobile: '919275245442',
          otp_length: 6,
          otp_expiry: 5,
        },
        timeout: 15000,
      }
    );

    console.log('MSG91 Response:', JSON.stringify(response.data));
  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

test();