const express = require('express');
const store = require('../data/store');

const router = express.Router();

router.get('/student', (request, response) => {
  response.json(store.getStudentDashboard(request.query.studentId));
});

router.get('/', (request, response) => {
  response.json(store.getStudentDashboard(request.query.studentId));
});

module.exports = router;
