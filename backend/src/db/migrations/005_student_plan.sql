-- Existing plans keep their aggregate essentials until a student supplies a breakdown.
ALTER TABLE financial_profiles
  ADD COLUMN rent numeric(12,2) CHECK (rent >= 0),
  ADD COLUMN groceries numeric(12,2) CHECK (groceries >= 0),
  ADD COLUMN electricity numeric(12,2) CHECK (electricity >= 0),
  ADD COLUMN other_essentials numeric(12,2) CHECK (other_essentials >= 0),
  ADD COLUMN savings_floor numeric(12,2) NOT NULL DEFAULT 0
    CHECK (savings_floor >= 0 AND savings_floor <= savings_target),
  ADD CONSTRAINT essential_estimate_sum CHECK (rent IS NULL OR
    fixed_expenses = rent + groceries + electricity + other_essentials);

ALTER TABLE money_jars ADD COLUMN reserve_field text CHECK
  (reserve_field IN ('fixed_expenses','rent','groceries','electricity','other_essentials'));
UPDATE money_jars SET reserve_field='fixed_expenses' WHERE kind='custom' AND name='Fixed Expenses';
