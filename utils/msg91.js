const axios = require("axios");

const MSG91_URL = "https://control.msg91.com/api/v5/otp";

function getConfig() {
  const { MSG91_AUTH_KEY, MSG91_TEMPLATE_ID } = process.env;

  if (!MSG91_AUTH_KEY || !MSG91_TEMPLATE_ID) {
    throw new Error("MSG91 credentials or OTP template ID missing");
  }

  return {
    headers: {
      authkey: MSG91_AUTH_KEY,
      "Content-Type": "application/json",
    },
  };
}

async function sendOTP(mobile) {
  const response = await axios.post(
    MSG91_URL,
    {},
    {
      ...getConfig(),
      params: {
        template_id: process.env.MSG91_TEMPLATE_ID,
        mobile,
        otp_length: 6,
        otp_expiry: 5,
      },
      timeout: 15000,
    }
  );

  console.log("MSG91 sendOTP response:", JSON.stringify(response.data));
  return response.data;
}

async function verifyOTP(mobile, otp) {
  const response = await axios.get(`${MSG91_URL}/verify`, {
    ...getConfig(),
    params: {
      mobile,
      otp,
    },
    timeout: 15000,
  });

  return response.data;
}

module.exports = { sendOTP, verifyOTP };