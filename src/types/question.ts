export type QuestionKind = "Objective" | "Theory";

export type Question = {
  id: string;
  prompt: string;
  subject: string;
  className: string;
  term: string;
  topic: string;
  kind: QuestionKind;
  answer: string;
};

export type NewQuestion = Omit<Question, "id">;