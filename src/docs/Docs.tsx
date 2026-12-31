// The documentation page at /docs. vite.config.ts draws it once, to plain HTML: the page itself runs no script.
export function Docs() {
  return (
    <>
      <header className="docs-top"><div className="docs-top-in">
        <a className="brand" href="/">Interim Draft Assistant</a>
        <span className="q">Documentation</span>
      </div></header>

      <div className="docs-layout">
      <nav className="docs-nav" aria-label="Documentation">
        <p className="docs-nav-head">On this page</p>
        <ol>
          <li><a href="#start">Getting started</a></li>
          <li><a href="#files">The files</a></li>
          <li><a href="#import">Importing the office's files</a>
            <ol>
              <li><a href="#import-what">What to drop in</a></li>
              <li><a href="#import-steps">The five steps</a></li>
              <li><a href="#import-alone">What it settles by itself</a></li>
              <li><a href="#import-forms">Fewer questions next time</a></li>
            </ol>
          </li>
          <li><a href="#sample">The sample data</a>
            <ol>
              <li><a href="#sample-this-year">This year</a></li>
              <li><a href="#sample-last-year">Last year</a></li>
              <li><a href="#sample-try">Things to try</a></li>
            </ol>
          </li>
          <li><a href="#fit">The fit file</a>
            <ol>
              <li><a href="#fit-what">What is in it</a></li>
              <li><a href="#fit-use">How the draft uses it</a></li>
              <li><a href="#fit-make">Where it comes from</a></li>
              <li><a href="#fit-try">Trying it</a></li>
            </ol>
          </li>
          <li><a href="#how">How it works</a>
            <ol>
              <li><a href="#rules">Rules every draft follows</a></li>
              <li><a href="#priority">Priority order</a></li>
              <li><a href="#after">After the draft</a></li>
              <li><a href="#data">Your data</a></li>
            </ol>
          </li>
          <li><a href="#words">Words used on the page</a></li>
        </ol>
        <p className="docs-nav-back"><a href="/">Back to the page</a></p>
      </nav>

      <main className="docs-main">
      <h1>Documentation</h1>
      <p className="lede">The Interim Draft Assistant reads the office's spreadsheets, builds a draft that puts sponsors on courses, explains each placement in one line, and lets the office move anyone before downloading the result to Excel. The draft is a starting point: the office makes the decisions.</p>

      <section id="start">
      <h2>Getting started</h2>
      <ol>
        <li><b>Add the files.</b> On Start, drop this year's files onto the page, or click <b>Choose files</b>. If you have the office's own exports instead, click <b>Import office files</b> (see <a href="#import">Importing the office's files</a>). To look around first, click <b>Use sample data</b>.</li>
        <li><b>Build.</b> Each file's row says <i>ready</i> or names the first problem. When all the needed files are ready, click <b>Build</b>.</li>
        <li><b>Work through To do.</b> It lists what needs a person: courses short of sponsors, teachers not placed, and people with no form.</li>
        <li><b>Move anyone.</b> Open a teacher, read the <b>Why</b> line, and click a course to move them there. <b>Undo</b> takes a move back.</li>
        <li><b>Download.</b> The workbook opens in Excel and follows the <b>Show names</b> switch.</li>
      </ol>
      </section>

      <section id="files">
      <h2>The files</h2>
      <p>Each file is an Excel <code>.xlsx</code> file. The file name says what it is, so it must be one of the names below. Only the first sheet is read, and row 1 holds the headers in this order. Click a file name to download its sample.</p>
      <p><b>Each file must match its sample:</b> the same header names in row 1, spelled the same and in the same order. A file whose headers differ is refused. For the office's own exports, with their own names and headers, use <a href="#import">Import office files</a>, which makes these files for you.</p>
      <div className="docs-table"><table>
        <thead><tr><th>File</th><th>Needed?</th><th>What it holds</th></tr></thead>
        <tbody>
          <tr><td><a href="/sample/courses.xlsx" download><code>courses.xlsx</code></a></td><td>Yes</td><td>Every course: code, name, type (International or Singapore), seats, offered (Yes or No), the certificate it needs, arrival country and city, vendor link.</td></tr>
          <tr><td><a href="/sample/staff.xlsx" download><code>staff.xlsx</code></a></td><td>Yes</td><td>Every teacher who can sponsor: email, name, and certificates held.</td></tr>
          <tr><td><a href="/sample/returning.xlsx" download><code>returning.xlsx</code></a></td><td>Yes</td><td>Sponsors going back to the course they ran: email and course code.</td></tr>
          <tr><td><a href="/sample/round1.xlsx" download><code>round1.xlsx</code></a></td><td>Yes</td><td>Round 1 forms: time, email, up to seven International choices, three written answers.</td></tr>
          <tr><td><a href="/sample/round2.xlsx" download><code>round2.xlsx</code></a></td><td>Later is fine</td><td>Round 2 forms: time, email, up to three International choices.</td></tr>
          <tr><td><a href="/sample/singapore.xlsx" download><code>singapore.xlsx</code></a></td><td>Later is fine</td><td>Singapore forms: time, email, up to five Singapore choices, two written answers.</td></tr>
          <tr><td><a href="/sample/past-allocation.xlsx" download><code>past-allocation.xlsx</code></a><br /><a href="/sample/past-round1.xlsx" download><code>past-round1.xlsx</code></a><br /><a href="/sample/past-round2.xlsx" download><code>past-round2.xlsx</code></a><br /><a href="/sample/past-singapore.xlsx" download><code>past-singapore.xlsx</code></a></td><td>Optional, all four or none</td><td>Last year's final list and last year's three forms. Added on the <b>Last year</b> tab of Start.</td></tr>
          <tr><td><a href="/sample/fit.xlsx" download><code>fit.xlsx</code></a></td><td>Optional</td><td>Facts found in what teachers wrote, checked by the office. See <a href="#fit">The fit file</a>.</td></tr>
        </tbody>
      </table></div>
      <p>A form file left out counts as nobody having sent that form. Round 2 and Singapore forms can be added after the draft is built, with <b>Add forms</b>. The office guide in the project folder (<code>docs/office-guide.md</code>) lists every header exactly.</p>
      </section>

      <section id="import">
      <h2>Importing the office's files</h2>
      <p>The office's own spreadsheets (Google Form responses, the course list, the returning list) have their own file names and headers, which can change from year to year, and course names and emails are often typed by hand. <b>Import office files</b> on Start turns them into the files above without rewriting anything in Excel. Nothing leaves the browser, as everywhere else on the page.</p>

      <h3 id="import-what">What to drop in</h3>
      <p>Drop or choose the office's files with any names, in any order. Each must be an Excel <code>.xlsx</code> file; a <code>.csv</code> is listed in red with a note to save it as <code>.xlsx</code>.</p>
      <div className="docs-table"><table>
        <thead><tr><th>File</th><th>Needed?</th><th>What it is used for</th></tr></thead>
        <tbody>
          <tr><td>Course list</td><td>Yes</td><td>Every course offered. A code, seats, type, offered or certificate column is read when there is one.</td></tr>
          <tr><td>Round 1 form</td><td>Yes</td><td>Round 1 responses: time, email, up to seven choices, and the written answers.</td></tr>
          <tr><td>Round 2 form, Singapore form</td><td>Optional</td><td>The later responses. If the course list has no Singapore courses, every course on the Singapore form is added as one.</td></tr>
          <tr><td>Returning list</td><td>Optional</td><td>Who ran a course last year, its code, and their answer to whether they are coming back.</td></tr>
          <tr><td>Last year's placements</td><td>Optional</td><td>Last year's final list. Used to find a returning sponsor's course this year from last year's code, for each course's code and seats, and for names.</td></tr>
          <tr><td>Staff list</td><td>Optional</td><td>Every teacher's email, name and certificates. Without it, the teachers are everyone on a form or the returning list.</td></tr>
        </tbody>
      </table></div>
      <p>A <b>Gender</b> column on the forms and the returning list is read when there is one. Without it, those teachers wait on To do, since only a Male or Female answer is placed.</p>

      <h3 id="import-steps">The five steps</h3>
      <p>The steps sit in a row at the top. A green tick means a step is done, a red number counts what it needs from you, and the big line above them always says what to do next. You can go back to any step at any time.</p>
      <ol>
        <li><b>Files.</b> What each file is, guessed from its name and headers. If a guess is wrong, change it in the file's dropdown. The kinds not added yet are listed below: red if needed, grey if optional. Two files of the same kind are both red until one is changed.</li>
        <li><b>Columns.</b> For each file, what the page needs from it, the column it was found in, and the first value under that column, so you can see it is the right one. A needed column that was not found is red: pick it from the dropdown. A column you pick by hand is remembered in this browser, so next year's files with the same header are read without asking.</li>
        <li><b>Matches.</b> Everything the page is not sure of, each with what was written and how often:
          <ul>
            <li><b>Course choices</b> that match no course. Pick the course, <b>Add as a new course</b>, or <b>Leave this choice out</b>.</li>
            <li><b>Returning sponsors' courses</b> whose old code is not found this year. Pick this year's course, or <b>Not coming back</b>.</li>
            <li><b>Answers on the returning list</b>, such as "Repeat my course": say whether each answer means <b>Coming back</b> or <b>Not coming back</b>. These are always asked, since a wrong guess would change who returns.</li>
            <li><b>Emails</b> that are not one address, or are not on the staff list. Pick the right address, <b>Add as a new teacher</b>, or <b>Leave this form out</b>.</li>
          </ul>
          When the page has a guess, such as a near spelling, it is already picked and outlined in red: click <b>Yes, that's it</b> to accept it, or pick another. Nothing it is unsure of is used until you say so.</li>
        <li><b>Courses.</b> The course list as the draft will read it, with each course's code, seats and whether it is offered. Change seats in the box and untick a course that is not running. A code comes from the course list, else last year's code for the same course, else it is made from the first four letters of the country and a number, as the office writes them. Seats come from the course list, else last year's sponsors on that course, else 2.</li>
        <li><b>Finish.</b> How many courses, teachers, returning sponsors and forms were read, and a short <b>Good to know</b> list. The files are checked the same way Start checks them. <b>Use these files</b> puts them on Start, ready to <b>Build</b>. <b>Download as a zip</b> saves them, to open in Excel or use another day.</li>
      </ol>

      <h3 id="import-alone">What it settles by itself</h3>
      <ul>
        <li>A course name written differently on a form still matches when only letter case, spaces, a dash or colon, an apostrophe, accents, "&amp;" or "and", or the country in front of it differ. So "Marovia – Coral Reef Survey" matches "Coral Reef Survey".</li>
        <li>A teacher who sent a form twice is read once, from the newest form.</li>
        <li>Choosing a role, such as On-Deck, on the Singapore form is not a course choice, so it is left out.</li>
        <li>Names come from the staff list. Without one, a name comes from last year's placements when its first initial and surname fit exactly one email, so "Mike Tan" and "Michael Tan" both fit mtan. Anyone else is named by the part of their email before the "@".</li>
      </ul>
      <p>Repeat forms, roles left out and teachers named by email are counted under <b>Good to know</b> on Finish.</p>

      <h3 id="import-forms">Fewer questions next time</h3>
      <p>Two settings in each Google Form remove most of the questions on <b>Matches</b>:</p>
      <ul>
        <li>Make every course choice a dropdown, filled in from the course list, so names always match.</li>
        <li>Turn on <b>Collect email addresses: Verified</b>, so every email is the teacher's school account.</li>
      </ul>
      </section>

      <section id="sample">
      <h2>The sample data</h2>
      <p>The sample data is an invented school with invented teachers and invented courses. No one in it is real, so it is safe to try anything: move people, break rules, start over. It is laid out exactly like the office's own files, so it doubles as a template.</p>
      <p>There are two ways to get it, on either tab of Start:</p>
      <ul>
        <li><b>Use sample data</b> puts the sample files straight into the page, ready to <b>Build</b>.</li>
        <li><b>Download sample data</b> saves them as a zip, so they can be opened in Excel. Typing over these files, with row 1 left as it is, is the easiest way to make the office's own.</li>
      </ul>

      <h3 id="sample-this-year">This year</h3>
      <p>On the <b>This year</b> tab the sample is the six files, in <code>sample-this-year.zip</code>:</p>
      <ul>
        <li><b>54 courses</b>: 44 International and 10 Singapore, with 110 seats between them. One course needs a scuba certificate.</li>
        <li><b>96 teachers</b> on the staff list. 19 are returning sponsors, and 25 sent no form at all.</li>
        <li><b>Forms in all three rounds</b>: Round 1 for most teachers, a smaller Round 2, and Singapore forms.</li>
        <li><b>Gender</b> on every form and the returning list. Three answers are not plain Male or Female (one blank, one "Prefer not to say", one two forms that disagree), so those teachers wait on To do.</li>
      </ul>
      <p>It is made to show the hard cases, not to be tidy: more teachers than seats, some popular courses, a certificate only a few hold, and people who never sent a form. So To do is not empty after Build, just as it would not be with real forms.</p>

      <h3 id="sample-last-year">Last year</h3>
      <p>On the <b>Last year</b> tab, <b>Use sample data</b> adds the six and last year's four invented files, in <code>sample-last-year.zip</code>. With them, each teacher's card and the download show how they did last year, and anyone who got none of their choices last year is put on a 1st to 4th choice first, where the rules allow.</p>

      <h3 id="sample-try">Things to try</h3>
      <ul>
        <li>Build, then open a teacher on <b>Teachers</b> and read the <b>Why</b> line.</li>
        <li>Move someone onto a full course: the page warns, but lets you.</li>
        <li>Turn on <b>Show names</b>, then <b>Download</b>, and compare it with a download with names off.</li>
        <li>Build from only <code>courses.xlsx</code>, <code>staff.xlsx</code>, <code>returning.xlsx</code> and <code>round1.xlsx</code>, then bring in <code>round2.xlsx</code> and <code>singapore.xlsx</code> with <b>Add forms</b>. With the sample, Round 2 places nobody and Singapore places 6. That is expected.</li>
      </ul>
      </section>

      <section id="fit">
      <h2>The fit file</h2>
      <p>Teachers write a few sentences on their forms: a language they speak, a club they run, something they cannot do. The rest of the page never reads those answers. <code>fit.xlsx</code> is how they can count: it lists short facts found in the answers, one per row, each checked by a person in the office before the file is added.</p>

      <h3 id="fit-what">What is in it</h3>
      <p>Row 1 holds five headers, and each row below is one fact about one teacher:</p>
      <div className="docs-table"><table>
        <thead><tr><th>Column</th><th>What goes in it</th><th>Example</th></tr></thead>
        <tbody>
          <tr><td>Email</td><td>The teacher, as in <code>staff.xlsx</code>.</td><td><i>a teacher's email</i></td></tr>
          <tr><td>Course Code</td><td>The course the fact is about, or empty for a fact about the teacher in general.</td><td>INT-09</td></tr>
          <tr><td>Kind</td><td>One of Language, Certificate, Experience, Skill or Limitation.</td><td>Experience</td></tr>
          <tr><td>Fact</td><td>A few words saying what was found.</td><td>Photography Walk</td></tr>
          <tr><td>Quote</td><td>The teacher's own words it came from, word for word.</td><td>"I run the school's photography club…"</td></tr>
        </tbody>
      </table></div>
      <p>A teacher can have many rows, or none. The Quote is there so the office can check each fact against what was actually written.</p>

      <h3 id="fit-use">How the draft uses it</h3>
      <ul>
        <li>It only breaks ties. Every rule and every earlier priority is settled first, exactly as without the file, so it never moves anyone off a better choice.</li>
        <li>Among drafts that are equally good on everything else, the draft puts as many teachers as it can on a course they have a fact for.</li>
        <li>A Limitation never counts as a fit, and neither does a general fact with no course code.</li>
        <li>After that, the draft stays as close as it can to the one built without the file, so adding it changes as little as possible.</li>
        <li>Each teacher's card shows what was found about them on its own line, and so does the download. It is never part of the <b>Why</b> line.</li>
      </ul>

      <h3 id="fit-make">Where it comes from</h3>
      <p>The file is made by the maintainer on a separate computer, with a reading tool run by hand on the written answers. The page itself never reads the answers, and never calls any outside service. Every row should then be checked by the office in Excel: delete any row that is wrong, and fix any that is close. Only then is it added on Start.</p>

      <h3 id="fit-try">Trying it</h3>
      <p><b>Use sample data</b> and <b>Download sample data</b> are the six files only. An invented <code>fit.xlsx</code>, with facts for the sample teachers, is in the project folder under <code>fixtures/fit</code>. After <b>Use sample data</b>, drop it on Start (or add it with <b>Choose files</b>), then click <b>Build</b>.</p>
      </section>

      <section id="how">
      <h2>How it works</h2>

      <h3 id="rules">Rules every draft follows</h3>
      <ul>
        <li>Each teacher is on one course at most.</li>
        <li>A course marked not offered in <code>courses.xlsx</code> gets nobody.</li>
        <li>A course that needs a certificate gets only teachers who hold it in <code>staff.xlsx</code>.</li>
        <li>A returning sponsor stays on the course they ran, if it is offered this year. If it is not, they are treated like anyone else.</li>
        <li>Anyone who sent a form is placed only on a course they listed, in any round.</li>
        <li>A course with a returning sponsor always runs, even with seats empty. Any other course runs with every seat filled, or not at all.</li>
        <li>Only a teacher whose <b>Gender</b> answer is Male or Female is placed. Anyone else, and anyone who sent no form, is left on To do for the office to place by hand. A returning sponsor stays on their course whatever their answer.</li>
        <li>A course runs only with at least one Male and one Female sponsor, unless it has a returning sponsor. So every course needs 2 seats or more: a one-seat course is refused on Start.</li>
      </ul>

      <h3 id="priority">Priority order</h3>
      <p>Each priority is settled first and then held fixed while the next one is worked out, so a later priority never trades away an earlier one.</p>
      <ol>
        <li><b>A Male and a Female sponsor</b> on courses that have a returning sponsor: as few as possible missing one.</li>
        <li><b>Fewest empty seats</b> on courses that have a returning sponsor.</li>
        <li><b>Last year's unlucky first</b>, only when last year's four files are added: as many as possible of those who got none of their choices last year are put on a 1st to 4th choice.</li>
        <li><b>Best choices overall.</b> Each placement scores 7 for a 1st choice down to 1 for a 7th, plus 20 for Round 1, 10 for Round 2 and 0 for Singapore, and the draft takes the highest total. So any Round 1 choice counts above any Round 2 choice, and any Round 2 choice above any Singapore one. A course listed in two rounds counts at its better score.</li>
        <li><b>Fewest people with no form</b> placed.</li>
        <li><b>Fit</b>, only when <code>fit.xlsx</code> is added: the tie-breaks described under <a href="#fit-use">How the draft uses it</a>.</li>
      </ol>
      <p>When the form was sent does not matter, and neither does the order of any file. The same files always give the same draft: the input is sorted by email and course code, never by name or T number.</p>

      <h3 id="after">After the draft</h3>
      <ul>
        <li>Every draft is checked against the rules above before it is shown. If no draft passes, nothing is shown.</li>
        <li>To do lists what needs a person: courses short of sponsors, over their seats, missing a certificate or missing a Male or Female sponsor, teachers not placed (with why, such as a Gender answer that is not Male or Female), and people with no form.</li>
        <li>Each teacher's card says why they are where they are, with facts only. It never names another teacher.</li>
        <li>You can move anyone anywhere. A move that breaks a rule, such as a full course or a missing certificate, is shown with a warning, not blocked.</li>
        <li>Undo and History step back through every change. Restore goes back to any earlier version.</li>
        <li>Add forms brings in Round 2 or Singapore forms later. Everyone on a course stays; only open seats and unplaced teachers are worked out.</li>
      </ul>

      <h3 id="data">Your data</h3>
      <ul>
        <li>Everything happens in this browser tab on this laptop. The files are read and the draft is worked out inside the page. Nothing is uploaded.</li>
        <li>The page is blocked by its own policy from sending anything to any other site. It only loads from this laptop's own server.</li>
        <li>Dropped files stay in memory until Build. The spreadsheets themselves are never saved.</li>
        <li><b>Import office files</b> also works in memory. The only thing it saves is which column you picked for each header, so next year's files are read the same way. No names, emails or answers are saved by it.</li>
        <li>After Build, what was read from them (names, emails, certificates and choices) and every version of the draft are saved in this browser, unencrypted, so a reload does not lose work. Anyone using this browser on this laptop could see them.</li>
        <li>Start over, at the bottom of History, deletes all of it from the browser.</li>
        <li>Each teacher gets a random T number at upload. With Show names off, the page shows T numbers and no emails. That changes only what you see: the names are still in the browser. T numbers are pseudonymous, not anonymous.</li>
        <li>Download follows the switch: names and emails with Show names on, T numbers only with it off. Once downloaded, the workbook is an ordinary file and the page's protections no longer apply to it.</li>
        <li>Last year's files are used only to work out each teacher's result last year. Entries that match nobody on this year's staff list are counted, never shown.</li>
      </ul>
      </section>

      <section id="words">
      <h2>Words used on the page</h2>
      <dl>
        <dt>Sponsor</dt><dd>A teacher who goes on a course with the students.</dd>
        <dt>Returning sponsor</dt><dd>A sponsor going back to the course they ran before, listed in <code>returning.xlsx</code>.</dd>
        <dt>Round 1, Round 2, Singapore</dt><dd>The three forms teachers send, in that order. Earlier rounds count for more.</dd>
        <dt>No form</dt><dd>A teacher on the staff list who sent none of the forms.</dd>
        <dt>T number</dt><dd>A random label given to each teacher at upload, shown in place of names while Show names is off.</dd>
        <dt>To do</dt><dd>The list of things in the draft that need a person to look at them.</dd>
        <dt>Version</dt><dd>The draft after one change. History lists every version, and Restore goes back to one.</dd>
      </dl>
      </section>
      </main>
      </div>
    </>
  );
}
