import { describe, it, expect } from 'vitest';
import {
  formatRelativeTime,
  formatShortDate,
  formatLongDate,
  formatTime,
  formatMessageTimestamp,
  isToday,
  isYesterday,
  getOnlineStatus,
} from '../../utils/date';

describe('date utilities', () => {
  const now = new Date();
  const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  describe('formatRelativeTime', () => {
    it('should format recent times correctly', () => {
      expect(formatRelativeTime(oneMinuteAgo)).toBe('1 minute ago');
      expect(formatRelativeTime(oneHourAgo)).toBe('1 hour ago');
      expect(formatRelativeTime(oneDayAgo)).toBe('1 day ago');
    });

    it('should handle just now', () => {
      const justNow = new Date(now.getTime() - 30 * 1000);
      expect(formatRelativeTime(justNow)).toBe('just now');
    });
  });

  describe('formatShortDate', () => {
    it('should format short date correctly', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      expect(formatShortDate(date)).toBe('Jan 15, 2024');
    });
  });

  describe('formatLongDate', () => {
    it('should format long date correctly', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      const result = formatLongDate(date);
      expect(result).toContain('January 15, 2024');
    });
  });

  describe('formatTime', () => {
    it('should format time correctly', () => {
      const date = new Date('2024-01-15T15:30:00Z');
      const result = formatTime(date);
      expect(result).toMatch(/\d{1,2}:\d{2} (AM|PM)/);
    });
  });

  describe('formatMessageTimestamp', () => {
    it('should format today messages', () => {
      const today = new Date(now.getTime() - 2 * 60 * 60 * 1000); // 2 hours ago
      const result = formatMessageTimestamp(today);
      expect(result).toMatch(/\d{1,2}:\d{2} (AM|PM)/);
    });

    it('should format yesterday messages', () => {
      const yesterday = new Date(now.getTime() - 25 * 60 * 60 * 1000); // 25 hours ago
      const result = formatMessageTimestamp(yesterday);
      expect(result).toContain('Yesterday');
    });
  });

  describe('isToday', () => {
    it('should detect today correctly', () => {
      const today = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      expect(isToday(today)).toBe(true);
      expect(isToday(oneDayAgo)).toBe(false);
    });
  });

  describe('isYesterday', () => {
    it('should detect yesterday correctly', () => {
      const yesterday = new Date(now.getTime() - 25 * 60 * 60 * 1000);
      expect(isYesterday(yesterday)).toBe(true);
      expect(isYesterday(oneDayAgo)).toBe(false);
    });
  });

  describe('getOnlineStatus', () => {
    it('should show online for recent activity', () => {
      const recent = new Date(now.getTime() - 2 * 60 * 1000); // 2 minutes ago
      expect(getOnlineStatus(recent)).toBe('Online');
    });

    it('should show last seen for older activity', () => {
      const older = new Date(now.getTime() - 2 * 60 * 60 * 1000); // 2 hours ago
      const result = getOnlineStatus(older);
      expect(result).toContain('Last seen');
    });
  });
});
