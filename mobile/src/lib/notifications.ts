import 'expo-sqlite/localStorage/install';

import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { upcomingCheckInReminders } from './attendance';
import { recordAttendance, useSchedule } from './data';
import type { Tables } from './database.types';

const CHECK_IN_CATEGORY = 'class_check_in';
const ACTION_ATTENDED = 'attended';
const ACTION_ABSENT = 'absent';
const ENABLED_KEY = 'unipilot.checkInNotifications';

/** iOS keeps at most 64 pending local notifications per app; stay well under it. */
const MAX_SCHEDULED = 50;
const SCHEDULE_DAYS = 14;

type CheckInData = {
  kind: 'check_in';
  courseId: string;
  sessionId: string;
  date: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let categoryReady: Promise<unknown> | null = null;

function ensureCategory() {
  categoryReady ??= Notifications.setNotificationCategoryAsync(CHECK_IN_CATEGORY, [
    { identifier: ACTION_ATTENDED, buttonTitle: 'I attended', options: { opensAppToForeground: false } },
    { identifier: ACTION_ABSENT, buttonTitle: 'I missed it', options: { opensAppToForeground: false, isDestructive: true } },
  ]);
  return categoryReady;
}

export function checkInNotificationsEnabled(): boolean {
  return globalThis.localStorage.getItem(ENABLED_KEY) === 'on';
}

/** Ask for permission when turning reminders on. Returns whether they are now enabled. */
export async function setCheckInNotificationsEnabled(enabled: boolean): Promise<boolean> {
  if (enabled) {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
  }
  globalThis.localStorage.setItem(ENABLED_KEY, enabled ? 'on' : 'off');
  if (!enabled) await cancelCheckIns();
  return enabled;
}

async function cancelCheckIns() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => (request.content.data as Partial<CheckInData> | undefined)?.kind === 'check_in')
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
}

type ScheduleData = Parameters<typeof upcomingCheckInReminders>[1];

/** Replace all check-in reminders with ones for the next two weeks of classes. */
export async function rescheduleCheckIns(schedule: ScheduleData) {
  await cancelCheckIns();
  if (!checkInNotificationsEnabled()) return;
  await ensureCategory();

  const reminders = upcomingCheckInReminders(new Date(), schedule, SCHEDULE_DAYS).slice(0, MAX_SCHEDULED);
  for (const { occurrence, fireAt } of reminders) {
    const data: CheckInData = {
      kind: 'check_in',
      courseId: occurrence.course.id,
      sessionId: occurrence.session.id,
      date: occurrence.date,
    };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: occurrence.course.name,
        body: 'Class just ended. Did you attend?',
        categoryIdentifier: CHECK_IN_CATEGORY,
        data,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    });
  }
}

async function handleResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Partial<CheckInData> | undefined;
  if (data?.kind !== 'check_in' || !data.courseId || !data.sessionId || !data.date) return;

  const status: Tables<'attendance_records'>['status'] | null =
    response.actionIdentifier === ACTION_ATTENDED
      ? 'attended'
      : response.actionIdentifier === ACTION_ABSENT
        ? 'absent'
        : null;
  // A plain tap just opens the app, where Today lists the unanswered class.
  if (!status) return;

  await recordAttendance({ course_id: data.courseId, session_id: data.sessionId, occurred_on: data.date, status });
}

/** Keeps reminders in sync with the schedule and records answers from notification buttons. */
export function useCheckInNotifications() {
  const schedule = useSchedule();
  const { semester, periods, courses, sessions, isLoading } = schedule;

  // Reschedule whenever the schedule data changes.
  const signature = JSON.stringify([semester, periods, courses.map((c) => [c.id, c.name]), sessions]);
  useEffect(() => {
    if (isLoading) return;
    rescheduleCheckIns({ semester, periods, courses, sessions }).catch(() => {
      // Reminders are best-effort; Today still lists unanswered classes.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, isLoading]);

  useEffect(() => {
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      handleResponse(last).finally(() => Notifications.clearLastNotificationResponse());
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleResponse(response).catch(() => {});
    });
    return () => subscription.remove();
  }, []);
}
