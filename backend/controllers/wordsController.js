import {
  createWord,
  getWordById,
  getWordsPage,
  updateWord,
  changeWordDifficulty,
  deleteWord,
} from "../services/wordsService.js";

export const listWords = async (req, res) => {
  const result = await getWordsPage(req.supabase, req.pagination);

  res.json(result);
};

export const getWord = async (req, res) => {
  const word = await getWordById(req.supabase, req.params.id);

  res.json({ data: word });
};

export const addWord = async (req, res) => {
  const { hebrew, persian, example_sentence, category } = req.body;

  const data = await createWord(req.supabase, req.user.id, {
    hebrew,
    persian,
    example_sentence,
    category,
  });
  res.status(201).json({ data: data });
};

export const editWord = async (req, res) => {
  const { hebrew, persian, example_sentence, category } = req.body;
  const wordId = req.params.id;
  const data = await updateWord(req.supabase, wordId, {
    hebrew,
    persian,
    example_sentence,
    category,
  });

  res.json({ data: data });
};

export const changeDifficulty = async (req, res) => {
  const { difficulty } = req.body;
  const wordId = req.params.id;

  const data = await changeWordDifficulty(req.supabase, wordId, difficulty);

  res.json({ data: data });
};

export const removeWord = async (req, res) => {
  const wordId = req.params.id;

  await deleteWord(req.supabase, wordId);

  return res.sendStatus(204);
};
