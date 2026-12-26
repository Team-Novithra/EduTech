const express = require('express');
const store = require('../data/store');

const router = express.Router();

router.get('/', (request, response) => {
  response.json(store.listQuestions(request.query));
});

router.get('/:id', (request, response) => {
  const question = store.getQuestion(request.params.id);
  if (!question) return response.status(404).json({ message: 'Problem not found' });
  return response.json(question);
});

router.post('/', (request, response) => {
  const question = store.createQuestion(request.body || {});
  response.status(201).json(question);
});

router.put('/:id', (request, response) => {
  const question = store.updateQuestion(request.params.id, request.body || {});
  if (!question) return response.status(404).json({ message: 'Problem not found' });
  return response.json(question);
});

router.delete('/:id', (request, response) => {
  if (!store.deleteQuestion(request.params.id)) {
    return response.status(404).json({ message: 'Problem not found' });
  }
  return response.status(204).send();
});

module.exports = router;
