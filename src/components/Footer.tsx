import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <Link to="/" className="font-display text-lg font-bold tracking-tight text-blue-950">
              StudyBridge
            </Link>
            <p className="mt-2 text-sm text-slate-600">
              Bridge the Gap. Share the Knowledge. Verified college study notes, previous question papers, and academic references curated by students and reviewers.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 text-sm">
            <div>
              <h3 className="font-display text-xs font-semibold text-slate-900">Platform</h3>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <Link to="/explore" className="hover:text-blue-900 transition-colors">
                    Explore Notes
                  </Link>
                </li>
                <li>
                  <Link to="/upload" className="hover:text-blue-900 transition-colors">
                    Share Your Notes
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="hover:text-blue-900 transition-colors">
                    Student Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-slate-900">Departments</h3>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <Link to="/explore?department=CSE" className="hover:text-blue-900 transition-colors">
                    Computer Science
                  </Link>
                </li>
                <li>
                  <Link to="/explore?department=AIML" className="hover:text-blue-900 transition-colors">
                    AI &amp; Machine Learning
                  </Link>
                </li>
                <li>
                  <Link to="/explore?department=ECE" className="hover:text-blue-900 transition-colors">
                    Electronics &amp; Comm.
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-slate-900">Company &amp; Legal</h3>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <Link to="/info/about" className="hover:text-blue-900 transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/info/contact" className="hover:text-blue-900 transition-colors">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/info/privacy" className="hover:text-blue-900 transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/info/terms" className="hover:text-blue-900 transition-colors">
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} StudyBridge Academic Exchange. All rights reserved.</p>
          <p>Sample demonstration materials are labeled separately from student submissions.</p>
        </div>
      </div>
    </footer>
  );
}
