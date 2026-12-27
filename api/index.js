const { handleHttpRequest } = require('../server');

module.exports = async function apiHandler(request, response) {
  await handleHttpRequest(request, response);
};
