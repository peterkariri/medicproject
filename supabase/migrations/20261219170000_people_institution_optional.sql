-- Let a person have no institution. Every person used to need one from the
-- institutions table, but imported mentors and SYPs come from application
-- forms that name their institution in free text (or not at all), so every
-- upload was refused by the database. Existing rows keep their institution;
-- the foreign key still applies whenever one is set. Nothing is deleted.

alter table people alter column "institutionId" drop not null;
