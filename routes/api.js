"use strict";

const threadsByBoard = new Map();

const createId = () =>
  `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;

const getBoardThreads = (board) => {
  if (!threadsByBoard.has(board)) {
    threadsByBoard.set(board, []);
  }
  return threadsByBoard.get(board);
};

const sanitizeReply = (reply) => ({
  _id: reply._id,
  text: reply.text,
  created_on: reply.created_on,
});

const sanitizeThreadForList = (thread) => ({
  _id: thread._id,
  text: thread.text,
  created_on: thread.created_on,
  bumped_on: thread.bumped_on,
  replies: thread.replies.slice(-3).map(sanitizeReply),
  replycount: thread.replies.length,
});

const sanitizeThreadWithReplies = (thread) => ({
  _id: thread._id,
  text: thread.text,
  created_on: thread.created_on,
  bumped_on: thread.bumped_on,
  replies: thread.replies.map(sanitizeReply),
});

module.exports = function (app) {
  app
    .route("/api/threads/:board")
    .post(function (req, res) {
      const { board } = req.params;
      const { text, delete_password } = req.body;

      const thread = {
        _id: createId(),
        text,
        delete_password,
        created_on: new Date(),
        bumped_on: new Date(),
        reported: false,
        replies: [],
      };

      const threads = getBoardThreads(board);
      threads.push(thread);

      res.status(200).json({ success: true });
    })
    .get(function (req, res) {
      const { board } = req.params;
      const threads = getBoardThreads(board);

      const response = threads
        .slice()
        .sort((a, b) => b.bumped_on - a.bumped_on)
        .slice(0, 10)
        .map(sanitizeThreadForList);

      res.status(200).json(response);
    })
    .put(function (req, res) {
      const { board } = req.params;
      const { thread_id } = req.body;
      const threads = getBoardThreads(board);

      const thread = threads.find((item) => item._id === thread_id);
      if (thread) {
        thread.reported = true;
      }

      res.status(200).send("reported");
    })
    .delete(function (req, res) {
      const { board } = req.params;
      const { thread_id, delete_password } = req.body;
      const threads = getBoardThreads(board);

      const threadIndex = threads.findIndex((item) => item._id === thread_id);
      if (threadIndex === -1) {
        return res.status(200).send("incorrect password");
      }

      if (threads[threadIndex].delete_password !== delete_password) {
        return res.status(200).send("incorrect password");
      }

      threads.splice(threadIndex, 1);
      return res.status(200).send("success");
    });

  app
    .route("/api/replies/:board")
    .post(function (req, res) {
      const { board } = req.params;
      const { thread_id, text, delete_password } = req.body;
      const threads = getBoardThreads(board);
      const thread = threads.find((item) => item._id === thread_id);

      if (!thread) {
        return res.status(200).send("thread not found");
      }

      const reply = {
        _id: createId(),
        text,
        delete_password,
        created_on: new Date(),
        reported: false,
      };

      thread.replies.push(reply);
      thread.bumped_on = new Date();

      return res.status(200).json({ success: true });
    })
    .get(function (req, res) {
      const { board } = req.params;
      const { thread_id } = req.query;
      const threads = getBoardThreads(board);
      const thread = threads.find((item) => item._id === thread_id);

      if (!thread) {
        return res.status(404).json({ error: "thread not found" });
      }

      return res.status(200).json(sanitizeThreadWithReplies(thread));
    })
    .put(function (req, res) {
      const { board } = req.params;
      const { thread_id, reply_id } = req.body;
      const threads = getBoardThreads(board);
      const thread = threads.find((item) => item._id === thread_id);

      if (thread) {
        const reply = thread.replies.find((item) => item._id === reply_id);
        if (reply) {
          reply.reported = true;
        }
      }

      res.status(200).send("reported");
    })
    .delete(function (req, res) {
      const { board } = req.params;
      const { thread_id, reply_id, delete_password } = req.body;
      const threads = getBoardThreads(board);
      const thread = threads.find((item) => item._id === thread_id);

      if (!thread) {
        return res.status(200).send("incorrect password");
      }

      const reply = thread.replies.find((item) => item._id === reply_id);
      if (!reply || reply.delete_password !== delete_password) {
        return res.status(200).send("incorrect password");
      }

      reply.text = "[deleted]";
      return res.status(200).send("success");
    });
};
