import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  downloads,
  noteFiles,
  notes,
  profiles,
  reports,
  reviews,
  subjects,
  verificationRequests,
} from './schema.ts';
import { generateStudyPdfBase64 } from '../lib/pdf-generator.ts';
import { hashPassword } from '../lib/session-token.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingSubjects = await db.select({ value: count() }).from(subjects);
  if ((existingSubjects[0]?.value ?? 0) > 0) {
    return;
  }

  const insertedSubjects = await db
    .insert(subjects)
    .values([
      {
        code: 'CS301',
        name: 'Data Structures & Algorithms',
        department: 'CSE',
        semester: 3,
        description: 'Trees, graphs, dynamic programming, and asymptotic complexity.',
      },
      {
        code: 'CS401',
        name: 'Database Management Systems',
        department: 'CSE',
        semester: 4,
        description: 'Relational algebra, normalization, B+ trees, transactions, and SQL.',
      },
      {
        code: 'CS402',
        name: 'Operating Systems',
        department: 'CSE',
        semester: 4,
        description: 'Process scheduling, synchronization, deadlocks, and virtual memory.',
      },
      {
        code: 'CS501',
        name: 'Computer Networks',
        department: 'CSE',
        semester: 5,
        description: 'OSI/TCP-IP layers, routing algorithms, congestion control, and DNS.',
      },
      {
        code: 'AI401',
        name: 'Foundations of Artificial Intelligence',
        department: 'AIML',
        semester: 4,
        description: 'Heuristic search, constraint satisfaction, and probabilistic reasoning.',
      },
      {
        code: 'AI501',
        name: 'Machine Learning',
        department: 'AIML',
        semester: 5,
        description: 'Supervised learning, regularization, SVMs, ensembles, and clustering.',
      },
      {
        code: 'AI601',
        name: 'Deep Learning & Neural Networks',
        department: 'AIML',
        semester: 6,
        description: 'Backpropagation, CNNs, transformers, attention, and optimization.',
      },
      {
        code: 'AI602',
        name: 'Natural Language Processing',
        department: 'AIML',
        semester: 6,
        description: 'Tokenization, word embeddings, sequence models, and language modeling.',
      },
      {
        code: 'EC301',
        name: 'Digital Logic & Computer Architecture',
        department: 'ECE',
        semester: 3,
        description: 'Combinational circuits, sequential FSMs, pipelining, and cache design.',
      },
      {
        code: 'MA201',
        name: 'Discrete Mathematics & Graph Theory',
        department: 'CSE',
        semester: 2,
        description: 'Propositional logic, combinatorics, recurrence relations, and planar graphs.',
      },
    ])
    .returning();

  const subjectByCode = new Map(insertedSubjects.map((s) => [s.code, s]));

  const demoPasswordHash = hashPassword('StudyBridge#2026');

  const insertedProfiles = await db
    .insert(profiles)
    .values([
      {
        uid: 'sample_admin_curator',
        email: 'curator@studybridge.edu',
        fullName: 'Dr. Kavya Nair',
        passwordHash: demoPasswordHash,
        role: 'admin',
        department: 'CSE',
        semester: 8,
        college: 'National Institute of Engineering',
        bio: 'Faculty Academic Reviewer & Repository Maintainer.',
        avatarUrl: '/src/assets/images/avatar_academic_curator_1797255033610.jpg',
        isActive: true,
      },
      {
        uid: 'sample_student_aarav',
        email: 'aarav.sharma@studybridge.edu',
        fullName: 'Aarav Sharma',
        passwordHash: demoPasswordHash,
        role: 'student',
        department: 'CSE',
        semester: 6,
        college: 'National Institute of Engineering',
        bio: 'CSE Senior sharing module-wise systems notes and exam papers.',
        isActive: true,
      },
      {
        uid: 'sample_student_meera',
        email: 'meera.iyer@studybridge.edu',
        fullName: 'Meera Iyer',
        passwordHash: demoPasswordHash,
        role: 'student',
        department: 'AIML',
        semester: 5,
        college: 'Institute of Technology & Research',
        bio: 'AIML undergraduate curating annotated ML derivations and lab manuals.',
        isActive: true,
      },
      {
        uid: 'sample_student_rohan',
        email: 'rohan.verma@studybridge.edu',
        fullName: 'Rohan Verma',
        passwordHash: demoPasswordHash,
        role: 'student',
        department: 'CSE',
        semester: 4,
        college: 'Central Engineering College',
        bio: 'Focused on algorithms, DBMS normalization, and past university papers.',
        isActive: true,
      },
    ])
    .returning();

  const curator = insertedProfiles[0];
  const aarav = insertedProfiles[1];
  const meera = insertedProfiles[2];
  const rohan = insertedProfiles[3];

  const sampleDefs = [
    {
      title: 'Trees, AVL Rotations & Graph Traversals — Complete Module 3 Notes',
      description:
        'Detailed lecture notes covering binary search trees, AVL balance factors and LL/RR/LR/RL rotations, BFS/DFS edge classifications, and Dijkstra shortest path proofs with worked examples.',
      department: 'CSE',
      semester: 3,
      subjectCode: 'CS301',
      module: 'Module 3',
      academicYear: '2025-26',
      fileType: 'Lecture Notes',
      fileName: 'CS301_Module3_Trees_Graphs_Notes.pdf',
      uploader: aarav,
      verificationStatus: 'Verified',
      downloadCount: 342,
      sections: [
        {
          heading: '1. AVL Trees & Balance Invariants',
          bullets: [
            'Balance Factor BF(v) = height(left) - height(right) must remain in {-1, 0, +1}.',
            'Single rotations (LL, RR) restore height balance in O(1) pointer updates.',
            'Double rotations (LR, RL) handle zig-zag insertions at the lowest imbalanced ancestor.',
          ],
        },
        {
          heading: '2. Graph Traversal & Shortest Paths',
          bullets: [
            'BFS uses a FIFO queue to discover unweighted shortest-path distances in O(V + E).',
            'DFS timestamps (discovery/finish) classify tree, back, forward, and cross edges.',
            'Dijkstra greedy relaxation requires non-negative edge weights and runs in O((V + E) log V).',
          ],
        },
      ],
    },
    {
      title: 'DBMS Normalization (1NF to BCNF) & Transaction Concurrency Guide',
      description:
        'Comprehensive Module 4 guide explaining functional dependencies, canonical cover, lossless join decomposition, 2PL strict locking, and conflict serializability precedence graphs.',
      department: 'CSE',
      semester: 4,
      subjectCode: 'CS401',
      module: 'Module 4',
      academicYear: '2025-26',
      fileType: 'Lecture Notes',
      fileName: 'CS401_Module4_Normalization_Concurrency.pdf',
      uploader: rohan,
      verificationStatus: 'Verified',
      downloadCount: 289,
      sections: [
        {
          heading: '1. Functional Dependencies & Normal Forms',
          bullets: [
            '2NF eliminates partial dependencies on candidate keys.',
            '3NF allows X -> A if X is a superkey or A is a prime attribute.',
            'BCNF requires every non-trivial FD determinant X to be a superkey.',
          ],
        },
        {
          heading: '2. ACID Transactions & Precedence Graphs',
          bullets: [
            'A schedule is conflict serializable iff its precedence graph is acyclic.',
            'Strict Two-Phase Locking (Strict 2PL) holds exclusive locks until commit to prevent cascading aborts.',
          ],
        },
      ],
    },
    {
      title: 'Supervised Learning, Bias-Variance Tradeoff & SVM Derivations',
      description:
        'Annotated AIML Module 2 notes covering ridge vs lasso regularization, dual Lagrangian formulation for Support Vector Machines, kernel trick, and ROC-AUC evaluation.',
      department: 'AIML',
      semester: 5,
      subjectCode: 'AI501',
      module: 'Module 2',
      academicYear: '2025-26',
      fileType: 'Lecture Notes',
      fileName: 'AI501_Module2_Supervised_SVM_Notes.pdf',
      uploader: meera,
      verificationStatus: 'Verified',
      downloadCount: 418,
      sections: [
        {
          heading: '1. Bias-Variance Decomposition',
          bullets: [
            'Expected prediction error decomposes into Bias^2 + Variance + Irreducible Noise.',
            'L2 (Ridge) shrinks correlated coefficients smoothly; L1 (Lasso) induces sparsity.',
          ],
        },
        {
          heading: '2. Maximum Margin Hyperplanes & Kernels',
          bullets: [
            'Primal objective minimizes 0.5 * ||w||^2 + C * sum(xi_i) subject to margin constraints.',
            'RBF kernel K(x, z) = exp(-gamma ||x - z||^2) maps inputs to infinite-dimensional space.',
          ],
        },
      ],
    },
    {
      title: 'Transformers, Self-Attention & Backpropagation Through Time',
      description:
        'Clean Module 3 reference sheet for Deep Learning covering scaled dot-product attention, multi-head projections, positional encodings, layer normalization, and AdamW optimizer.',
      department: 'AIML',
      semester: 6,
      subjectCode: 'AI601',
      module: 'Module 3',
      academicYear: '2025-26',
      fileType: 'Reference Material',
      fileName: 'AI601_Module3_Transformers_Attention.pdf',
      uploader: meera,
      verificationStatus: 'Verified',
      downloadCount: 376,
      sections: [
        {
          heading: '1. Scaled Dot-Product Attention',
          bullets: [
            'Attention(Q, K, V) = softmax((Q * K^T) / sqrt(d_k)) * V.',
            'Scaling by sqrt(d_k) prevents softmax saturation when dimensionality is large.',
          ],
        },
        {
          heading: '2. Residual Connections & Normalization',
          bullets: [
            'Pre-LN architectures stabilize gradient flow in deep transformer blocks.',
            'Causal masking sets upper-triangular attention logits to -infinity during autoregressive decoding.',
          ],
        },
      ],
    },
    {
      title: 'Operating Systems End-Semester Previous Question Paper (2024 & 2025)',
      description:
        'Compiled university end-semester question papers for Operating Systems with step-by-step CPU scheduling Gantt charts, Banker algorithm safety sequences, and page replacement solutions.',
      department: 'CSE',
      semester: 4,
      subjectCode: 'CS402',
      module: 'Question Bank',
      academicYear: '2024-25',
      fileType: 'Question Paper',
      fileName: 'CS402_OS_Solved_Question_Papers_2024_2025.pdf',
      uploader: aarav,
      verificationStatus: 'Verified',
      downloadCount: 512,
      sections: [
        {
          heading: 'Part A — Process Synchronization & Deadlocks',
          bullets: [
            'Q1. Compare Semaphore wait/signal atomicity vs Monitor condition variables (10 Marks).',
            'Q2. Given Allocation & Max matrices for 5 processes, verify Safe Sequence using Banker Algorithm.',
          ],
        },
        {
          heading: 'Part B — Virtual Memory & Page Replacement',
          bullets: [
            'Q3. Compute page faults for reference string 7,0,1,2,0,3,0,4 under LRU and Optimal (3 frames).',
            'Q4. Explain multi-level paging vs inverted page tables and TLB effective access time.',
          ],
        },
      ],
    },
    {
      title: 'Natural Language Processing — Tokenization, Word2Vec & Seq2Seq Assignment',
      description:
        'Solved Module 1 & 2 assignment covering Byte-Pair Encoding merges, Skip-Gram negative sampling loss, TF-IDF weighting, and beam search decoding.',
      department: 'AIML',
      semester: 6,
      subjectCode: 'AI602',
      module: 'Module 1',
      academicYear: '2025-26',
      fileType: 'Assignment',
      fileName: 'AI602_NLP_Embeddings_Assignment.pdf',
      uploader: meera,
      verificationStatus: 'Verified',
      downloadCount: 195,
      sections: [
        {
          heading: '1. Subword Tokenization (BPE)',
          bullets: [
            'Iteratively merge the most frequent adjacent character/symbol pair in the training corpus.',
            'Eliminates out-of-vocabulary failures while preserving compact vocabulary sizes.',
          ],
        },
        {
          heading: '2. Distributional Semantics',
          bullets: [
            'Skip-gram predicts context words given center word; CBOW averages context vectors.',
            'Cosine similarity measures angular alignment invariant to vector magnitude.',
          ],
        },
      ],
    },
    {
      title: 'Computer Networks TCP Congestion Control & Subnetting Practice Sheet',
      description:
        'CIDR subnet mask calculation exercises, TCP AIMD slow-start vs congestion avoidance diagrams, and BGP/OSPF routing comparison tables.',
      department: 'CSE',
      semester: 5,
      subjectCode: 'CS501',
      module: 'Module 2',
      academicYear: '2025-26',
      fileType: 'Reference Material',
      fileName: 'CS501_TCP_Subnetting_Practice.pdf',
      uploader: rohan,
      verificationStatus: 'Pending Verification',
      downloadCount: 0,
      sections: [
        {
          heading: '1. Variable Length Subnet Masking (VLSM)',
          bullets: [
            'Allocate largest host block first to avoid address space fragmentation.',
            'Broadcast address equals network address bitwise OR inverse subnet mask.',
          ],
        },
      ],
    },
    {
      title: 'Digital Logic Pipelining & Hazard Resolution Quick Formula Sheet',
      description:
        'Draft cheat-sheet covering data forwarding paths, branch prediction penalties, and cache set-associativity index/tag bit calculations.',
      department: 'ECE',
      semester: 3,
      subjectCode: 'EC301',
      module: 'Module 4',
      academicYear: '2024-25',
      fileType: 'Reference Material',
      fileName: 'EC301_Pipelining_Cache_Formulas.pdf',
      uploader: rohan,
      verificationStatus: 'Rejected',
      rejectionReason:
        'Missing complete cache miss-penalty derivation steps in Section 2. Please upload the full annotated version.',
      downloadCount: 0,
      sections: [
        {
          heading: '1. 5-Stage RISC Pipeline Hazards',
          bullets: [
            'Structural, Data (RAW/WAR/WAW), and Control hazards resolved via forwarding and stalls.',
          ],
        },
      ],
    },
  ];

  const insertedNotes: (typeof notes.$inferSelect)[] = [];

  for (const def of sampleDefs) {
    const subj = subjectByCode.get(def.subjectCode);
    const pdf = generateStudyPdfBase64({
      title: def.title,
      subject: `${def.subjectCode} — ${subj?.name ?? def.subjectCode}`,
      department: def.department,
      semester: def.semester,
      module: def.module,
      academicYear: def.academicYear,
      fileType: def.fileType,
      uploaderName: def.uploader.fullName,
      sections: def.sections,
    });

    const [createdNote] = await db
      .insert(notes)
      .values({
        title: def.title,
        description: def.description,
        department: def.department,
        semester: def.semester,
        subjectId: subj?.id ?? null,
        subjectName: subj?.name ?? def.subjectCode,
        module: def.module,
        academicYear: def.academicYear,
        fileType: def.fileType,
        fileName: def.fileName,
        fileSize: pdf.byteSize,
        mimeType: 'application/pdf',
        uploaderId: def.uploader.id,
        uploaderName: def.uploader.fullName,
        verificationStatus: def.verificationStatus,
        rejectionReason: def.rejectionReason ?? '',
        isSample: true,
        downloadCount: def.downloadCount,
        averageRating: def.verificationStatus === 'Verified' ? 4.8 : 0,
        ratingCount: def.verificationStatus === 'Verified' ? 2 : 0,
      })
      .returning();

    insertedNotes.push(createdNote);

    await db.insert(noteFiles).values({
      noteId: createdNote.id,
      fileDataBase64: pdf.base64,
    });

    await db.insert(verificationRequests).values({
      noteId: createdNote.id,
      submittedById: def.uploader.id,
      reviewedById: def.verificationStatus === 'Pending Verification' ? null : curator.id,
      status: def.verificationStatus,
      notes:
        def.verificationStatus === 'Verified'
          ? 'Verified against official syllabus and module outcomes.'
          : def.rejectionReason ?? 'Awaiting faculty/admin review.',
      reviewedAt: def.verificationStatus === 'Pending Verification' ? null : new Date(),
    });
  }

  // Seed authentic reviews for verified sample notes
  const verifiedSampleNotes = insertedNotes.filter((n) => n.verificationStatus === 'Verified');
  for (const n of verifiedSampleNotes) {
    await db.insert(reviews).values([
      {
        noteId: n.id,
        userId: aarav.id === n.uploaderId ? meera.id : aarav.id,
        rating: 5,
        comment: 'Clear derivations and exam-ready diagrams. Helped me revise the full module in one evening.',
      },
      {
        noteId: n.id,
        userId: rohan.id === n.uploaderId ? curator.id : rohan.id,
        rating: 5,
        comment: 'Well-structured PDF formatting with accurate worked examples.',
      },
    ]);

    await db.insert(downloads).values({
      noteId: n.id,
      userId: rohan.id,
    });
  }

  // Seed one sample open report on a verified note so admin report workflow is demonstrable immediately
  if (verifiedSampleNotes[0]) {
    await db.insert(reports).values({
      noteId: verifiedSampleNotes[0].id,
      reporterId: rohan.id,
      reason: 'Duplicate File',
      details: 'Similar AVL rotation handout exists under Module 2 archive; please verify syllabus alignment.',
      status: 'Open',
    });
  }
}
