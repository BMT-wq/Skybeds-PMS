import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from './src/lib/firebase';

async function checkRoom403() {
  const q = query(collection(db, 'rooms'), where('so_phong', '==', '403'));
  const snap = await getDocs(q);
  if (snap.empty) {
    console.log('Room 403 not found in rooms collection');
  } else {
    snap.forEach(doc => {
      console.log(`Room 403 found with ID: ${doc.id}`);
      console.log('Data:', doc.data());
    });
  }
}

checkRoom403();
