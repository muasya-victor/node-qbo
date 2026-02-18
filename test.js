const axios = require('axios');

axios
  .get('https://oauth.platform.intuit.com')
  .then((res) => console.log('Connected'))
  .catch((err) => console.error(err));
