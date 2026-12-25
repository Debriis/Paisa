ALTER TABLE budgets ADD COLUMN period text NOT NULL DEFAULT 'month' CHECK (period IN ('day','week','month'));
ALTER TABLE budgets DROP CONSTRAINT budgets_user_id_category_id_key;
ALTER TABLE budgets ADD UNIQUE(user_id,category_id,period);
ALTER TABLE financial_profiles ADD COLUMN next_income_date date;
