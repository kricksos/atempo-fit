begin;

alter table public.analytics_events
  drop constraint if exists analytics_events_event_name_check;

alter table public.analytics_events
  add constraint analytics_events_event_name_check
  check (event_name in ('dashboard_viewed', 'workout_started', 'workout_completed', 'weight_logged', 'plan_generated', 'signup_completed', 'dashboard_usage_segment', 'web_usage_segment'));

commit;
