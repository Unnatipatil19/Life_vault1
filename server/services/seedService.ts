import { config } from '../config/env.ts';
import { logger } from '../config/logger.ts';
import { DEMO_USER_EMAIL, DEMO_USER_ID } from '../constants/index.ts';
import { capsuleRepository } from '../repositories/capsuleRepository.ts';
import { mediaRepository } from '../repositories/mediaRepository.ts';
import { memoryRepository } from '../repositories/memoryRepository.ts';
import { reminderRepository } from '../repositories/reminderRepository.ts';
import { userRepository } from '../repositories/userRepository.ts';
import { hashPassword } from '../utils/crypto.ts';
import { localDateTimeToUtcDate } from '../utils/datetime.ts';

const STITCH_IMAGES = {
  avatar:
    'https://lh3.googleusercontent.com/aida/ALJJyrA-j9o3SGpZBBKzdxWS_fx27eL1tqts915U3Fu4AyALvpVgr7dE_3-x4yxckevUjl3yDjVPP_x5PPePH4I5sy70yh8McEldOjN0s67j43w8QzxnEpBvoDrjZPxsLNyi2O7i-bJVFbpsW0tAyCLa1h3BBFVJL4eVfW9qsW6nTLun58KXFrXnvLd-b-epHePcr-OHotjqk2ZHd1E1UKwz7j4Rp5gVpdoNF29n4xsHDgmgqDvl0h4',
  keys:
    'https://lh3.googleusercontent.com/aida/ALJJyrBMGZTqNJ8tw0o5jX6wiQmfA0XQg5hZ93gy4ikvJgF2pdJnxs_IQmVLuFglkByaD7VVcUXeTVntzEB7otIPulXGv7kro5KGi5Vzqgec26E2VNu0R796KN_y0QyAtR42csJdbHC2F9vKNrjmawifgjEvsWd0QKlECvD2aEc9vxjIfnDCMqo5T_JOdLh-aYj3qLT2CLnZVxx_-Ljx9gh92qjWSmKrKCJm28ZWl8BFmIcvx0xts8C6CBbVvV5HoTie',
  mysuru:
    'https://lh3.googleusercontent.com/aida/ALJJyrDyMB_L-tM3m3h-XoS61-pdTevWvO5dBIcRC4H_yR0W8B1_gdKmr4HFx9G6DVR6YApxOqYdr1PAqTElVTEhGhJPemz9Zf_B-Ttg8DwYkYK96pjY6WZ2ykKhITPOUTo0t9PUtjz9tlvJbnO8KfYLqQnN3bfAhYxxQ6uT3wixfgcS5cQfer29glU82dENZXvcuvgWNIG_dBUTPpZVaH25BkPqgS1TwGIqva_tgTQVo8tLxDjOmh3XhvszP7g-cROZ',
  rajmachi:
    'https://lh3.googleusercontent.com/aida/ALJJyrDZ0yNjUMJgm3NV7CzEq7d0FMrBEj6rDKXK4OJcRQnQEGie4C76MAmOHqEYH8Tm7Kz8YvbgAr4hvzOYElJmusR6gbDny28LmEbo3DBDyt7eb1ZJuDKx27bvGLKxkiVhdAuMFqQIuFeqZ_PoaDZ1fI_JQ5dYvCxmqzfG3lf8W4Wb7rKNrykC6edpGl9P9Dx-V3e3AAo8lgNAIgDDVCyqahqak31J9gktU0rJa6QL-PMUdK9s8A6JF0zySBAPG_8d',
  cubbon:
    'https://lh3.googleusercontent.com/aida/ALJJyrBQS95gPHxvtWwuV-1XQnaK_jqvZAjVAoPZHQgZecBhY21fIsUg238fSXW2TVywLloxZFjog0EGhXdqK4GrPy05rEnM6CMoAbPWM1AeyKhT7vkUf0RYdTqjWp8fOu3v9ufmeX00zbY7ohuZirVYCD0v2E_YHg0ZTMASOtr_AJvsQ0idI5UR2TGs8A_qTynN3FBSgxujhD1roA6B20gNIiPXVIeSP_wBtHLleysCzP7uTbokpqkVadQmVn1UaA',
};

export async function seedDemoArchiveIfEnabled(): Promise<void> {
  if (!config.enableDemoAuth) return;

  const existing = await userRepository.findByEmail(DEMO_USER_EMAIL);
  if (existing) return;

  const { hash, salt } = hashPassword('lifevault-demo-2026');
  await userRepository.createUser({
    id: DEMO_USER_ID,
    name: 'Rohan Sharma',
    email: DEMO_USER_EMAIL,
    passwordHash: hash,
    passwordSalt: salt,
    avatarUrl: STITCH_IMAGES.avatar,
    timezone: 'Asia/Kolkata',
    language: 'en-IN',
    createdAt: new Date('2025-01-10T06:00:00.000Z'),
  });

  const memories = [
    {
      id: 'mem_indiranagar_keys',
      title: 'Keys to our Indiranagar apartment',
      story:
        'Unpacked the bookshelves before assembling the bed. Brewed the first pot of filter coffee while the morning sun hit the teak dining table.\n\nEverything was still in cardboard boxes, but having our own quiet corner of Indiranagar felt worth marking down immediately.',
      eventDate: '2026-11-02',
      location: 'Indiranagar, Bengaluru',
      category: 'Milestones' as const,
      createdAt: new Date('2026-11-02T05:30:00.000Z'),
    },
    {
      id: 'mem_amma_birthday',
      title: "Amma's 60th birthday dinner",
      story:
        'Three generations around the courtyard table. Dad played old Kishore Kumar records after dessert while everyone shared stories from the 1990s.',
      eventDate: '2026-10-19',
      location: 'Mysuru',
      category: 'Family' as const,
      createdAt: new Date('2026-10-19T16:15:00.000Z'),
    },
    {
      id: 'mem_rajmachi_trek',
      title: 'Monsoon trek to Rajmachi Fort',
      story:
        'Four hours through steady rain and valley mist. The clouds parted for ten minutes at the summit—long enough for hot chai and a quiet view.',
      eventDate: '2026-08-18',
      location: 'Rajmachi Fort, Lonavala',
      category: 'Travel' as const,
      createdAt: new Date('2026-08-18T11:45:00.000Z'),
    },
    {
      id: 'mem_cubbon_walk',
      title: 'Morning walk before starting the new role',
      story:
        'Took an hour in Cubbon Park before logging in for day one. Wrote down three things I wanted to learn this year.',
      eventDate: '2026-03-14',
      location: 'Cubbon Park, Bengaluru',
      category: 'Career' as const,
      createdAt: new Date('2026-03-14T02:30:00.000Z'),
    },
    {
      id: 'mem_diwali_pune',
      title: 'Diwali terrace lanterns in Pune',
      story:
        'Strung paper akash kandil lanterns across the old terrace railing before dusk. Neighbours brought up warm karanji and chakli.',
      eventDate: '2025-10-20',
      location: 'Kothrud, Pune',
      category: 'Family' as const,
      createdAt: new Date('2025-10-20T14:20:00.000Z'),
    },
    {
      id: 'mem_hampi_weekend',
      title: 'First solo weekend in Hampi',
      story:
        'Rented a bicycle before sunrise and rode past the Tungabhadra boulders to Vittala Temple while the morning fog still clung to the banana plantations.',
      eventDate: '2025-02-09',
      location: 'Hampi, Karnataka',
      category: 'Travel' as const,
      createdAt: new Date('2025-02-09T09:10:00.000Z'),
    },
  ];

  for (const m of memories) {
    await memoryRepository.createForOwner(DEMO_USER_ID, m);
  }

  const mediaItems = [
    {
      id: 'med_keys',
      ownerId: DEMO_USER_ID,
      parentType: 'memory' as const,
      parentId: 'mem_indiranagar_keys',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.keys,
      alt: 'Brass house keys on a sunlit wooden dining table beside filter coffee and book boxes',
      mimeType: 'image/jpeg',
      sizeBytes: 245760,
      createdAt: new Date('2026-11-02T05:30:00.000Z'),
    },
    {
      id: 'med_mysuru',
      ownerId: DEMO_USER_ID,
      parentType: 'memory' as const,
      parentId: 'mem_amma_birthday',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.mysuru,
      alt: 'Indian family dinner table in a courtyard lit by warm string lights',
      mimeType: 'image/jpeg',
      sizeBytes: 312000,
      createdAt: new Date('2026-10-19T16:15:00.000Z'),
    },
    {
      id: 'med_rajmachi',
      ownerId: DEMO_USER_ID,
      parentType: 'memory' as const,
      parentId: 'mem_rajmachi_trek',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.rajmachi,
      alt: 'Lush green Sahyadri mountain hills in monsoon mist near Lonavala',
      mimeType: 'image/jpeg',
      sizeBytes: 288400,
      createdAt: new Date('2026-08-18T11:45:00.000Z'),
    },
    {
      id: 'med_cubbon',
      ownerId: DEMO_USER_ID,
      parentType: 'memory' as const,
      parentId: 'mem_cubbon_walk',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.cubbon,
      alt: 'Tree-lined walking path in Cubbon Park Bengaluru in golden morning sunlight',
      mimeType: 'image/jpeg',
      sizeBytes: 274100,
      createdAt: new Date('2026-03-14T02:30:00.000Z'),
    },
    {
      id: 'med_cap_blr_1',
      ownerId: DEMO_USER_ID,
      parentType: 'capsule' as const,
      parentId: 'cap_bengaluru_first_year',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.cubbon,
      alt: 'Early morning walk in Cubbon Park during the first month in Bengaluru',
      mimeType: 'image/jpeg',
      sizeBytes: 274100,
      createdAt: new Date('2025-12-01T02:30:00.000Z'),
    },
    {
      id: 'med_cap_blr_2',
      ownerId: DEMO_USER_ID,
      parentType: 'capsule' as const,
      parentId: 'cap_bengaluru_first_year',
      kind: 'external' as const,
      externalUrl: STITCH_IMAGES.keys,
      alt: 'Morning filter coffee and keys on a sunlit table',
      mimeType: 'image/jpeg',
      sizeBytes: 245760,
      createdAt: new Date('2025-12-01T02:30:00.000Z'),
    },
  ];

  for (const asset of mediaItems) {
    await mediaRepository.create(asset);
  }

  await capsuleRepository.createForOwner(DEMO_USER_ID, {
    id: 'cap_bengaluru_first_year',
    title: 'First year in Bengaluru',
    letter:
      'Dear future me — If you are reading this on December 1st, 2026, you made it through the first full year in a new city. I hope the morning walks around Cubbon Park stuck, and that you still call home every Sunday night.',
    sealedAtUtc: new Date('2025-12-01T02:30:00.000Z'),
    unlockAtUtc: new Date('2026-12-01T02:30:00.000Z'),
    timezone: 'IST',
    createdAt: new Date('2025-12-01T02:30:00.000Z'),
  });

  await capsuleRepository.createForOwner(DEMO_USER_ID, {
    id: 'cap_35_self',
    title: 'Letter to my 35-year-old self',
    letter:
      'You set this aside in 2025 when everything felt fast. Take a breath, look back at how far you have walked, and ask whether you are still making time for quiet Sunday mornings with family.',
    sealedAtUtc: new Date('2025-11-14T03:30:00.000Z'),
    unlockAtUtc: new Date('2028-11-14T03:30:00.000Z'),
    timezone: 'IST',
    createdAt: new Date('2025-11-14T03:30:00.000Z'),
  });

  await reminderRepository.createForOwner(DEMO_USER_ID, {
    id: 'rem_dad_retirement',
    title: "Dad's retirement dinner",
    date: '2026-12-12',
    time: '09:00',
    timezone: 'IST',
    nextOccurrenceUtc: localDateTimeToUtcDate('2026-12-12', '09:00', 'IST'),
    channel: 'Email & in-app notification',
    createdAt: new Date('2026-11-20T09:00:00.000Z'),
  });

  await reminderRepository.createForOwner(DEMO_USER_ID, {
    id: 'rem_rajmachi_anniversary',
    title: 'Rajmachi trek anniversary',
    date: '2027-08-18',
    time: '08:00',
    timezone: 'IST',
    nextOccurrenceUtc: localDateTimeToUtcDate('2027-08-18', '08:00', 'IST'),
    channel: 'Email & in-app notification',
    linkedMemoryId: 'mem_rajmachi_trek',
    isAnniversary: true,
    createdAt: new Date('2026-08-18T12:00:00.000Z'),
  });

  logger.info('demo_archive_seeded', { userId: DEMO_USER_ID });
}
