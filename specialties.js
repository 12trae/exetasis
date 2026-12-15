'use strict';

const EXAM_RULES = { theory: 30, practical: 10, minutes: 120, pass: 10 };
const SPECIALTIES = [
  {
    id: 'hvac',
    name: 'Τεχνίτης Ψυκτικών και Κλιματιστικών Έργων',
    shortName: 'Ψύξη και Κλιματισμός',
    source: '«Τεχνίτης Ψυκτικών και Κλιματιστικών Έργων», 60 σελίδες',
    bankFile: 'typed-packs/hvac.js', count: 200,
    art: 'hvac-cover.png',
    storageKey: 'eoppep-v2-progress',
    exam: EXAM_RULES,
    topics: {
      tools: 'Εργαλεία, υλικά & Η/Υ',
      ac: 'Κλιματισμός & δίκτυα αέρα',
      air: 'Ψυχρομετρία & αερισμός',
      cool: 'Ψύξη & ψυκτικός κύκλος',
      drawing: 'Τεχνικό σχέδιο',
      thermal: 'Θερμοδυναμική & φορτία',
      electric: 'Ηλεκτρολογία',
      safety: 'Ασφάλεια & διαρροές',
      other: 'Λοιπά'
    }
  },
  { ...{"id":"auto-electric","name":"Τεχνίτης Ηλεκτρολογικών Συστημάτων Συμβατικού και Ηλεκτρικού Αυτοκινήτου","shortName":"Ηλεκτρολογικά Συστήματα Αυτοκινήτου","source":"«Τεχνίτης Ηλεκτρολογικών Συστημάτων Συμβατικού και Ηλεκτρικού Αυτοκινήτου», 75 σελίδες","bankFile":"typed-packs/auto-electric.js","art":"art/auto-electric.png","count":200,"storageKey":"exetasis-progress-auto-electric","topics":{"electric":"Ηλεκτρικά κυκλώματα και μετρήσεις","vehicle":"Συστήματα αυτοκινήτου","energy":"Συσσωρευτές και ηλεκτροκίνηση","safety":"Ασφάλεια και διαγνώσεις","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"cooking","name":"Μαγειρικής Τέχνης","shortName":"Μαγειρική Τέχνη","source":"«Μαγειρικής Τέχνης», 57 σελίδες","bankFile":"typed-packs/cooking.js","art":"art/cooking.png","count":200,"storageKey":"exetasis-progress-cooking","topics":{"hygiene":"Υγιεινή και ασφάλεια τροφίμων","food":"Πρώτες ύλες","cook":"Τεχνικές και παρασκευές","kitchen":"Οργάνωση κουζίνας και μενού","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"hotel","name":"Ξενοδοχειακών Επιχειρήσεων","shortName":"Ξενοδοχειακές Επιχειρήσεις","source":"«Ξενοδοχειακών Επιχειρήσεων», 64 σελίδες","bankFile":"typed-packs/hotel.js","art":"art/hotel.png","count":200,"storageKey":"exetasis-progress-hotel","topics":{"rooms":"Υποδοχή και κρατήσεις","service":"Σέρβις και επισιτισμός","manage":"Διοίκηση και μάρκετινγκ","guest":"Επικοινωνία και τουρισμός","other":"Λοιπά"},"note":"Το θεωρητικό θέμα 149 εμφανίζεται στην τράπεζα. Η λύση του PDF είναι ελλιπής, οπότε το θέμα εξαιρείται από τις συνεδρίες."}, exam: EXAM_RULES },
  { ...{"id":"jewelry","name":"Αργυροχρυσοχοΐας","shortName":"Αργυροχρυσοχοΐα","source":"«Αργυροχρυσοχοΐας», 68 σελίδες","bankFile":"typed-packs/jewelry.js?topics=1","art":"art/jewelry.png","count":200,"storageKey":"exetasis-progress-jewelry","topics":{"acids":"Οξέα","metals":"Μεταλλογνωσία","stones":"Πολύτιμοι Λίθοι","make":"Εργαλεία και κατασκευή","design":"Σχέδιο και ιστορία κοσμήματος","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"logistics","name":"Υπάλληλος Διαχείρισης Εφοδιαστικής Αλυσίδας (Logistics)","shortName":"Εφοδιαστική Αλυσίδα (Logistics)","source":"«Υπάλληλος Διαχείρισης Εφοδιαστικής Αλυσίδας (Logistics)», 68 σελίδες","bankFile":"typed-packs/logistics.js","art":"art/logistics.png","count":200,"storageKey":"exetasis-progress-logistics","topics":{"supply":"Εφοδιαστική αλυσίδα και μεταφορές","stock":"Αποθήκη και αποθέματα","systems":"Πληροφοριακά και εμπορικά συστήματα","office":"Διοίκηση, μισθοδοσία και λογιστική","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"metal","name":"Τεχνίτης Μεταλλικών Κατασκευών","shortName":"Μεταλλικές Κατασκευές","source":"«Τεχνίτης Μεταλλικών Κατασκευών», 73 σελίδες","bankFile":"typed-packs/metal.js","art":"art/metal.png","count":200,"storageKey":"exetasis-progress-metal","topics":{"steel":"Μέταλλα και υλικά","tools":"Εργαλεία, σχέδιο και κατεργασίες","weld":"Συγκολλήσεις και αέρια","electric":"Ηλεκτρολογία και ασφάλεια","other":"Λοιπά"},"note":"Το πρακτικό θέμα 18 εμφανίζεται στην τράπεζα. Η λύση παραπέμπει σε επιλογή που λείπει, οπότε το θέμα εξαιρείται από τις συνεδρίες."}, exam: EXAM_RULES },
  { ...{"id":"gas","name":"Τεχνίτης Αερίων Καυσίμων","shortName":"Αέρια Καύσιμα (Φυσικό Αέριο)","source":"«Τεχνίτης Αερίων Καυσίμων», 65 σελίδες","bankFile":"typed-packs/gas.js?topics=1","art":"art/gas.png","count":200,"storageKey":"exetasis-progress-gas","topics":{"gas":"Ιδιότητες καυσίμων και καύση","install":"Αγωγοί και εγκαταστάσεις","burner":"Καυστήρες, λέβητες και ρυθμιστές","safety":"Ασφάλεια και έλεγχοι","diagrams":"Σχέδια","other":"Λοιπά"},"note":"Το θεωρητικό θέμα 59 εξαιρείται από τις συνεδρίες γιατί η λύση του παραπέμπει σε ανύπαρκτη επιλογή. Στη σελίδα 62 ο αριθμός 101 εμφανίζεται δύο φορές. Η δεύτερη γραμμή αντιστοιχεί στο 102 με βάση τη σειρά του πίνακα."}, exam: EXAM_RULES },
  { ...{"id":"machinery","name":"Χειριστής Μηχανημάτων","shortName":"Χειρισμός Μηχανημάτων","source":"«Χειριστής Μηχανημάτων», 71 σελίδες","bankFile":"typed-packs/machinery.js","art":"art/machinery.png","count":200,"storageKey":"exetasis-progress-machinery","topics":{"machine":"Μηχανήματα και χειρισμός","systems":"Κινητήρες και συστήματα","service":"Συντήρηση και διαγνώσεις","safety":"Ασφάλεια και σήμανση","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"bakery","name":"Αρτοποιίας-Ζαχαροπλαστικής","shortName":"Αρτοποιία και Ζαχαροπλαστική","source":"«Αρτοποιίας-Ζαχαροπλαστικής», 63 σελίδες","bankFile":"typed-packs/bakery.js","art":"art/bakery.png","count":200,"storageKey":"exetasis-progress-bakery","topics":{"bread":"Αρτοποιία και ζύμες","pastry":"Ζαχαροπλαστική και παρασκευές","bake":"Εξοπλισμός και ψήσιμο","hygiene":"Υγιεινή και αποθήκευση","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"woodworking","name":"Ξυλουργών-Επιπλοποιών","shortName":"Ξυλουργική και Επιπλοποιία","source":"«Ξυλουργών-Επιπλοποιών», 79 σελίδες","bankFile":"typed-packs/woodworking.js","art":"art/woodworking.png","count":200,"storageKey":"exetasis-progress-woodworking","topics":{"timber":"Ξυλεία και υλικά","tools":"Εργαλεία και μηχανήματα","furniture":"Σχεδίαση και κατασκευή επίπλων","finish":"Επιφανειακή επεξεργασία και ασφάλεια","other":"Λοιπά"}}, exam: EXAM_RULES },
  { ...{"id":"electric-lifts","name":"Τεχνίτης Ηλεκτρολογικών Εργασιών και Ανελκυστήρων","shortName":"Ηλεκτρολογικές Εργασίες και Ανελκυστήρες","source":"«Τεχνίτης Ηλεκτρολογικών Εργασιών και Ανελκυστήρων», 72 σελίδες","bankFile":"typed-packs/electric-lifts.js","art":"art/electric-lifts.png","count":200,"storageKey":"exetasis-progress-electric-lifts","topics":{"electric":"Κυκλώματα και μετρήσεις","wiring":"Εγκαταστάσεις και αυτοματισμοί","lift":"Ανελκυστήρες και μηχανισμοί","safety":"Προστασία και συντήρηση","other":"Λοιπά"}}, exam: EXAM_RULES }
];
