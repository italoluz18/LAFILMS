import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAILS,
  BookingItem,
  ClientItem,
  DeliveryStatus,
  ExpenseCategory,
  ExpenseItem,
  FIELD_LIMITS,
  PackageCategory,
  PackageItem,
  PaymentMethod,
  PaymentRecord,
  StudioDoc,
} from '../types';
import {
  addDaysISO,
  computePaymentStatus,
  generateSafeId,
  getTodayISO,
  sanitizeStr,
} from '../utils/formatters';

function studioDocRef(uid: string) {
  return doc(db, 'studios', uid);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export interface AuthorizationCheckResult {
  authorized: boolean;
  isAdmin: boolean;
  reason?: 'not_listed' | 'paused' | 'unverified';
}

export async function checkUserAuthorization(
  email: string | null | undefined,
  emailVerified: boolean,
): Promise<AuthorizationCheckResult> {
  if (!email || !emailVerified) {
    return { authorized: false, isAdmin: false, reason: 'unverified' };
  }
  const normalized = email.trim().toLowerCase();
  if ((ADMIN_EMAILS as readonly string[]).includes(normalized)) {
    return { authorized: true, isAdmin: true };
  }

  const path = `authorizedEmails/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'authorizedEmails', normalized));
    if (!snap.exists()) {
      return { authorized: false, isAdmin: false, reason: 'not_listed' };
    }
    const data = snap.data();
    if (!data.active) {
      return { authorized: false, isAdmin: false, reason: 'paused' };
    }
    return { authorized: true, isAdmin: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function authorizeEmail(
  adminEmail: string,
  emailInput: string,
  displayName: string,
  notes: string,
): Promise<void> {
  const normalized = emailInput.trim().toLowerCase().slice(0, FIELD_LIMITS.authorizedEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('E-mail inválido. Informe um endereço completo (ex.: nome@gmail.com).');
  }
  const path = `authorizedEmails/${normalized}`;
  const ref = doc(db, 'authorizedEmails', normalized);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName: sanitizeStr(displayName, FIELD_LIMITS.authorizedDisplayName),
        notes: sanitizeStr(notes, FIELD_LIMITS.authorizedNotes),
        active: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: normalized,
        displayName: sanitizeStr(displayName, FIELD_LIMITS.authorizedDisplayName),
        notes: sanitizeStr(notes, FIELD_LIMITS.authorizedNotes),
        active: true,
        addedBy: sanitizeStr(adminEmail.toLowerCase(), FIELD_LIMITS.authorizedEmail),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleAuthorizedEmailActive(email: string, active: boolean): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const path = `authorizedEmails/${normalized}`;
  try {
    await updateDoc(doc(db, 'authorizedEmails', normalized), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAuthorizedEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const path = `authorizedEmails/${normalized}`;
  try {
    await deleteDoc(doc(db, 'authorizedEmails', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function ensureStudioAndSeedIfFirstTime(
  uid: string,
  ownerEmail: string,
  ownerName: string,
): Promise<StudioDoc> {
  const ref = studioDocRef(uid);
  const path = `studios/${uid}`;
  const cleanEmail = sanitizeStr(ownerEmail.toLowerCase(), FIELD_LIMITS.authorizedEmail);
  const cleanName = sanitizeStr(ownerName, FIELD_LIMITS.authorizedDisplayName);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (!data.ownerEmail || (!data.ownerName && cleanName)) {
        await updateDoc(ref, {
          ownerEmail: data.ownerEmail || cleanEmail,
          ownerName: data.ownerName || cleanName,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        id: snap.id,
        ownerId: data.ownerId,
        ownerEmail: data.ownerEmail || cleanEmail,
        ownerName: data.ownerName || cleanName,
        name: data.name || 'LA FILMS',
        sampleSeeded: Boolean(data.sampleSeeded),
      };
    }

    // Primeiro acesso: cria o estúdio individual e carrega dados iniciais de exemplo (<= 10 docs)
    const batch = writeBatch(db);
    batch.set(ref, {
      ownerId: uid,
      ownerEmail: cleanEmail,
      ownerName: cleanName,
      name: 'LA FILMS',
      sampleSeeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    appendSampleDocsToBatch(batch, uid);
    await batch.commit();

    return {
      id: uid,
      ownerId: uid,
      ownerEmail: cleanEmail,
      ownerName: cleanName,
      name: 'LA FILMS',
      sampleSeeded: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function appendSampleDocsToBatch(batch: ReturnType<typeof writeBatch>, uid: string) {
  const today = getTodayISO();
  const in3Days = addDaysISO(today, 3);
  const in10Days = addDaysISO(today, 10);
  const lastWeek = addDaysISO(today, -6);

  const pkgStudioId = generateSafeId('pkg');
  const pkgWeddingId = generateSafeId('pkg');
  const pkgCorpId = generateSafeId('pkg');

  const clientCoupleId = generateSafeId('cli');
  const clientCorpId = generateSafeId('cli');

  const bookingStudioId = generateSafeId('bkg');
  const bookingWeddingId = generateSafeId('bkg');
  const bookingCorpId = generateSafeId('bkg');

  const paymentWeddingId = generateSafeId('pay');

  batch.set(doc(db, 'studios', uid, 'packages', pkgStudioId), {
    ownerId: uid,
    name: 'Pacote Estúdio Completo',
    category: 'Estúdio' as PackageCategory,
    photosCount: '40 fotos tratadas',
    videosDescription: '1 reel vertical editado (30s)',
    coverageHours: '2 horas de sessão',
    deliveryTimeframe: '7 dias úteis',
    includedDescription:
      'Sessão em estúdio com 3 trocas de figurino, iluminação editorial, seleção online e tratamento fino de pele e cor.',
    defaultPrice: 950,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'packages', pkgWeddingId), {
    ownerId: uid,
    name: 'Cobertura de Casamento Clássico',
    category: 'Casamento' as PackageCategory,
    photosCount: '450+ fotos tratadas',
    videosDescription: 'Filme principal (8-12 min) + Teaser (1 min)',
    coverageHours: '8 horas de cobertura',
    deliveryTimeframe: '30 dias úteis',
    includedDescription:
      'Making of, cerimônia e recepção com 2 cinegrafistas e 1 fotógrafo, captação de áudio dos votos e entrega em galeria digital privada.',
    defaultPrice: 5800,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'packages', pkgCorpId), {
    ownerId: uid,
    name: 'Evento Corporativo & Institucional',
    category: 'Empresarial' as PackageCategory,
    photosCount: '120 fotos em alta resolução',
    videosDescription: 'Aftermovie dinâmico (2 min) + 3 cortes para redes',
    coverageHours: '4 horas de cobertura',
    deliveryTimeframe: '5 dias úteis',
    includedDescription:
      'Cobertura fotográfica e audiovisual de palestras, estandes, entrevistas rápidas e entrega prévia de 15 fotos em até 24h.',
    defaultPrice: 2400,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'clients', clientCoupleId), {
    ownerId: uid,
    name: 'Mariana & Rafael',
    phone: '(11) 98432-1190',
    email: 'mariana.rafael@exemplo.com',
    notes: 'Preferem coloração quente e natural. Cerimônia ao ar livre no fim da tarde.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'clients', clientCorpId), {
    ownerId: uid,
    name: 'TechNova Soluções',
    phone: '(11) 97120-4400',
    email: 'eventos@technova.exemplo.com',
    notes: 'Solicitar nota fiscal após quitação. Contato direto com Paula (Marketing).',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'bookings', bookingStudioId), {
    ownerId: uid,
    clientId: clientCoupleId,
    clientName: 'Mariana & Rafael',
    clientPhone: '(11) 98432-1190',
    packageId: pkgStudioId,
    packageName: 'Pacote Estúdio Completo',
    isCustomPackage: false,
    category: 'Estúdio' as PackageCategory,
    includedItems:
      '40 fotos tratadas · 1 reel vertical (30s) · 2h de sessão · Ensaio pré-wedding em estúdio com fundo ciclorama.',
    date: lastWeek,
    time: '15:00',
    location: 'Estúdio LA FILMS',
    basePrice: 950,
    additionAmount: 0,
    discountAmount: 0,
    totalAmount: 950,
    paidAmount: 0,
    remainingAmount: 950,
    paymentStatus: 'Pendente',
    deliveryStatus: 'Em edição',
    notes: 'Fundo cinza neutro e iluminação suave. Cliente vai escolher as 40 fotos até sexta.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'bookings', bookingCorpId), {
    ownerId: uid,
    clientId: clientCorpId,
    clientName: 'TechNova Soluções',
    clientPhone: '(11) 97120-4400',
    packageId: pkgCorpId,
    packageName: 'Evento Corporativo & Institucional',
    isCustomPackage: false,
    category: 'Evento' as PackageCategory,
    includedItems:
      '120 fotos em alta resolução · Aftermovie (2 min) + 3 cortes verticais · 4h de cobertura · 15 fotos prévias em 24h.',
    date: in3Days,
    time: '09:00',
    location: 'Centro de Convenções Paulista — Sala 3',
    basePrice: 2400,
    additionAmount: 300,
    discountAmount: 0,
    totalAmount: 2700,
    paidAmount: 0,
    remainingAmount: 2700,
    paymentStatus: 'Pendente',
    deliveryStatus: 'A fazer',
    notes: 'Acréscimo de R$ 300 para 1 hora extra de cobertura do coquetel de encerramento.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'bookings', bookingWeddingId), {
    ownerId: uid,
    clientId: clientCoupleId,
    clientName: 'Mariana & Rafael',
    clientPhone: '(11) 98432-1190',
    packageId: pkgWeddingId,
    packageName: 'Cobertura de Casamento Clássico',
    isCustomPackage: false,
    category: 'Casamento' as PackageCategory,
    includedItems:
      '450+ fotos tratadas · Filme principal + Teaser · 8h de cobertura · Entrega em 30 dias úteis.',
    date: in10Days,
    time: '16:30',
    location: 'Espaço Jardim das Oliveiras — Km 28',
    basePrice: 5800,
    additionAmount: 0,
    discountAmount: 300,
    totalAmount: 5500,
    paidAmount: 2000,
    remainingAmount: 3500,
    paymentStatus: 'Entrada Paga',
    deliveryStatus: 'A fazer',
    notes: 'Desconto de R$ 300 por fechamento combinado com ensaio pré-wedding. Restante até 2 dias antes do evento.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'studios', uid, 'payments', paymentWeddingId), {
    ownerId: uid,
    bookingId: bookingWeddingId,
    clientId: clientCoupleId,
    clientName: 'Mariana & Rafael',
    amount: 2000,
    date: lastWeek,
    method: 'Pix' as PaymentMethod,
    note: 'Sinal de reserva da data (entrada)',
    createdAt: serverTimestamp(),
  });
}

export async function updateStudioName(uid: string, name: string): Promise<void> {
  const path = `studios/${uid}`;
  try {
    await updateDoc(studioDocRef(uid), {
      name: sanitizeStr(name, FIELD_LIMITS.studioName) || 'LA FILMS',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearAllStudioData(uid: string): Promise<void> {
  const collections = ['payments', 'bookings', 'clients', 'packages', 'expenses'] as const;
  try {
    for (const colName of collections) {
      const colRef = collection(db, 'studios', uid, colName);
      const q = query(colRef, where('ownerId', '==', uid), limit(300));
      const snap = await getDocs(q);
      if (snap.empty) continue;
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `studios/${uid}`);
  }
}

export async function restoreSampleData(uid: string): Promise<void> {
  try {
    await clearAllStudioData(uid);
    const batch = writeBatch(db);
    appendSampleDocsToBatch(batch, uid);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `studios/${uid}`);
  }
}

// --- PACKAGES ---
export interface PackageInput {
  name: string;
  category: PackageCategory;
  photosCount: string;
  videosDescription: string;
  coverageHours: string;
  deliveryTimeframe: string;
  includedDescription: string;
  defaultPrice: number;
  active: boolean;
}

export async function savePackage(
  uid: string,
  input: PackageInput,
  existingId?: string,
): Promise<string> {
  const id = existingId || generateSafeId('pkg');
  const path = `studios/${uid}/packages/${id}`;
  const ref = doc(db, 'studios', uid, 'packages', id);
  const payload = {
    name: sanitizeStr(input.name, FIELD_LIMITS.packageName) || 'Pacote sem nome',
    category: input.category,
    photosCount: sanitizeStr(input.photosCount, FIELD_LIMITS.photosCount),
    videosDescription: sanitizeStr(input.videosDescription, FIELD_LIMITS.videosDescription),
    coverageHours: sanitizeStr(input.coverageHours, FIELD_LIMITS.coverageHours),
    deliveryTimeframe: sanitizeStr(input.deliveryTimeframe, FIELD_LIMITS.deliveryTimeframe),
    includedDescription: sanitizeStr(input.includedDescription, FIELD_LIMITS.includedDescription),
    defaultPrice: Math.max(0, Number(input.defaultPrice) || 0),
    active: Boolean(input.active),
  };

  try {
    if (existingId) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePackageActive(uid: string, pkg: PackageItem): Promise<void> {
  const path = `studios/${uid}/packages/${pkg.id}`;
  try {
    await updateDoc(doc(db, 'studios', uid, 'packages', pkg.id), {
      active: !pkg.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removePackage(uid: string, id: string): Promise<void> {
  const path = `studios/${uid}/packages/${id}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'packages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- CLIENTS ---
export interface ClientInput {
  name: string;
  phone: string;
  email: string;
  notes: string;
}

export async function saveClient(
  uid: string,
  input: ClientInput,
  existingId?: string,
): Promise<string> {
  const id = existingId || generateSafeId('cli');
  const path = `studios/${uid}/clients/${id}`;
  const ref = doc(db, 'studios', uid, 'clients', id);
  const payload = {
    name: sanitizeStr(input.name, FIELD_LIMITS.clientName) || 'Cliente',
    phone: sanitizeStr(input.phone, FIELD_LIMITS.clientPhone) || 'Sem telefone',
    email: sanitizeStr(input.email, FIELD_LIMITS.clientEmail),
    notes: sanitizeStr(input.notes, FIELD_LIMITS.clientNotes),
  };

  try {
    if (existingId) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeClient(uid: string, id: string): Promise<void> {
  const path = `studios/${uid}/clients/${id}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'clients', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- BOOKINGS & PAYMENTS ---
export interface BookingFormInput {
  clientMode: 'existing' | 'new';
  clientId: string;
  newClientName: string;
  newClientPhone: string;
  newClientEmail: string;
  packageId: string;
  packageName: string;
  isCustomPackage: boolean;
  category: PackageCategory;
  includedItems: string;
  date: string;
  time: string;
  location: string;
  basePrice: number;
  additionAmount: number;
  discountAmount: number;
  initialPaidAmount: number;
  initialPaymentDate: string;
  initialPaymentMethod: PaymentMethod;
  initialPaymentNote: string;
  deliveryStatus: DeliveryStatus;
  notes: string;
}

export async function saveBooking(
  uid: string,
  input: BookingFormInput,
  existingBooking?: BookingItem,
  existingClient?: ClientItem,
): Promise<string> {
  const bookingId = existingBooking?.id || generateSafeId('bkg');
  const path = `studios/${uid}/bookings/${bookingId}`;

  const basePrice = Math.max(0, Number(input.basePrice) || 0);
  const additionAmount = Math.max(0, Number(input.additionAmount) || 0);
  const discountAmount = Math.max(0, Number(input.discountAmount) || 0);
  const totalAmount = Math.max(0, basePrice + additionAmount - discountAmount);

  try {
    const batch = writeBatch(db);

    let resolvedClientId = input.clientId;
    let resolvedClientName = existingClient?.name || existingBooking?.clientName || '';
    let resolvedClientPhone = existingClient?.phone || existingBooking?.clientPhone || '';

    if (!existingBooking && input.clientMode === 'new') {
      resolvedClientId = generateSafeId('cli');
      resolvedClientName = sanitizeStr(input.newClientName, FIELD_LIMITS.clientName) || 'Novo Cliente';
      resolvedClientPhone = sanitizeStr(input.newClientPhone, FIELD_LIMITS.clientPhone) || 'Sem contato';
      batch.set(doc(db, 'studios', uid, 'clients', resolvedClientId), {
        ownerId: uid,
        name: resolvedClientName,
        phone: resolvedClientPhone,
        email: sanitizeStr(input.newClientEmail, FIELD_LIMITS.clientEmail),
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (existingBooking) {
      const paidAmount = existingBooking.paidAmount;
      const remainingAmount = Math.max(0, totalAmount - paidAmount);
      const paymentStatus = computePaymentStatus(totalAmount, paidAmount);

      batch.update(doc(db, 'studios', uid, 'bookings', bookingId), {
        clientId: resolvedClientId,
        clientName: sanitizeStr(resolvedClientName, FIELD_LIMITS.clientName),
        clientPhone: sanitizeStr(resolvedClientPhone, FIELD_LIMITS.clientPhone),
        packageId: input.isCustomPackage ? 'custom' : input.packageId,
        packageName: sanitizeStr(input.packageName, FIELD_LIMITS.packageName) || 'Pacote Personalizado',
        isCustomPackage: Boolean(input.isCustomPackage),
        category: input.category,
        includedItems: sanitizeStr(input.includedItems, FIELD_LIMITS.includedItems),
        date: input.date,
        time: input.time,
        location: sanitizeStr(input.location, FIELD_LIMITS.location) || 'A definir',
        basePrice,
        additionAmount,
        discountAmount,
        totalAmount,
        paidAmount,
        remainingAmount,
        paymentStatus,
        deliveryStatus: input.deliveryStatus,
        notes: sanitizeStr(input.notes, FIELD_LIMITS.bookingNotes),
        updatedAt: serverTimestamp(),
      });
    } else {
      const initialPaid = Math.max(0, Number(input.initialPaidAmount) || 0);
      const remainingAmount = Math.max(0, totalAmount - initialPaid);
      const paymentStatus = computePaymentStatus(totalAmount, initialPaid);

      batch.set(doc(db, 'studios', uid, 'bookings', bookingId), {
        ownerId: uid,
        clientId: resolvedClientId,
        clientName: sanitizeStr(resolvedClientName, FIELD_LIMITS.clientName),
        clientPhone: sanitizeStr(resolvedClientPhone, FIELD_LIMITS.clientPhone),
        packageId: input.isCustomPackage ? 'custom' : input.packageId,
        packageName: sanitizeStr(input.packageName, FIELD_LIMITS.packageName) || 'Pacote Personalizado',
        isCustomPackage: Boolean(input.isCustomPackage),
        category: input.category,
        includedItems: sanitizeStr(input.includedItems, FIELD_LIMITS.includedItems),
        date: input.date,
        time: input.time,
        location: sanitizeStr(input.location, FIELD_LIMITS.location) || 'A definir',
        basePrice,
        additionAmount,
        discountAmount,
        totalAmount,
        paidAmount: initialPaid,
        remainingAmount,
        paymentStatus,
        deliveryStatus: input.deliveryStatus,
        notes: sanitizeStr(input.notes, FIELD_LIMITS.bookingNotes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (initialPaid > 0) {
        const payId = generateSafeId('pay');
        batch.set(doc(db, 'studios', uid, 'payments', payId), {
          ownerId: uid,
          bookingId,
          clientId: resolvedClientId,
          clientName: sanitizeStr(resolvedClientName, FIELD_LIMITS.clientName),
          amount: initialPaid,
          date: input.initialPaymentDate || getTodayISO(),
          method: input.initialPaymentMethod,
          note: sanitizeStr(input.initialPaymentNote || 'Entrada do agendamento', FIELD_LIMITS.paymentNote),
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return bookingId;
  } catch (error) {
    handleFirestoreError(
      error,
      existingBooking ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function updateBookingDeliveryStatus(
  uid: string,
  bookingId: string,
  deliveryStatus: DeliveryStatus,
): Promise<void> {
  const path = `studios/${uid}/bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'studios', uid, 'bookings', bookingId), {
      deliveryStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBookingNotes(
  uid: string,
  bookingId: string,
  notes: string,
): Promise<void> {
  const path = `studios/${uid}/bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'studios', uid, 'bookings', bookingId), {
      notes: sanitizeStr(notes, FIELD_LIMITS.bookingNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordBookingPayment(
  uid: string,
  booking: BookingItem,
  amount: number,
  date: string,
  method: PaymentMethod,
  note: string,
): Promise<void> {
  const safeAmount = Number(amount);
  if (!Number.isFinite(safeAmount) || safeAmount <= 0) return;

  const payId = generateSafeId('pay');
  const path = `studios/${uid}/payments/${payId}`;
  const newPaid = Math.max(0, booking.paidAmount + safeAmount);
  const newRemaining = Math.max(0, booking.totalAmount - newPaid);
  const newStatus = computePaymentStatus(booking.totalAmount, newPaid);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'studios', uid, 'payments', payId), {
      ownerId: uid,
      bookingId: booking.id,
      clientId: booking.clientId,
      clientName: sanitizeStr(booking.clientName, FIELD_LIMITS.clientName),
      amount: safeAmount,
      date: date || getTodayISO(),
      method,
      note: sanitizeStr(note, FIELD_LIMITS.paymentNote),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'studios', uid, 'bookings', booking.id), {
      paidAmount: newPaid,
      remainingAmount: newRemaining,
      paymentStatus: newStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePaymentAndSyncBooking(
  uid: string,
  booking: BookingItem,
  payment: PaymentRecord,
): Promise<void> {
  const path = `studios/${uid}/payments/${payment.id}`;
  const newPaid = Math.max(0, booking.paidAmount - payment.amount);
  const newRemaining = Math.max(0, booking.totalAmount - newPaid);
  const newStatus = computePaymentStatus(booking.totalAmount, newPaid);

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'studios', uid, 'payments', payment.id));
    batch.update(doc(db, 'studios', uid, 'bookings', booking.id), {
      paidAmount: newPaid,
      remainingAmount: newRemaining,
      paymentStatus: newStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeBooking(
  uid: string,
  bookingId: string,
  relatedPayments: PaymentRecord[],
): Promise<void> {
  const path = `studios/${uid}/bookings/${bookingId}`;
  try {
    const batch = writeBatch(db);
    relatedPayments.forEach((p) => {
      batch.delete(doc(db, 'studios', uid, 'payments', p.id));
    });
    batch.delete(doc(db, 'studios', uid, 'bookings', bookingId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- EXPENSES ---
export interface ExpenseInput {
  description: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string;
}

export async function saveExpense(
  uid: string,
  input: ExpenseInput,
  existingId?: string,
): Promise<string> {
  const id = existingId || generateSafeId('exp');
  const path = `studios/${uid}/expenses/${id}`;
  const ref = doc(db, 'studios', uid, 'expenses', id);
  const payload = {
    description: sanitizeStr(input.description, FIELD_LIMITS.expenseDescription) || 'Despesa',
    category: input.category,
    amount: Math.max(0.01, Number(input.amount) || 0.01),
    date: input.date || getTodayISO(),
    notes: sanitizeStr(input.notes, FIELD_LIMITS.expenseNotes),
  };

  try {
    if (existingId) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(ref, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeExpense(uid: string, id: string): Promise<void> {
  const path = `studios/${uid}/expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'studios', uid, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
