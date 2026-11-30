
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


# --------------------------------------------------
# COMPACT FORMATTING
# --------------------------------------------------

def set_compact_spacing(paragraph, after=0, before=0):
    paragraph.paragraph_format.space_before = Pt(before)
    paragraph.paragraph_format.space_after = Pt(after)
    paragraph.paragraph_format.line_spacing = 1.0


def set_font(run, size=8.5, bold=False, italic=False):
    run.font.name = "Arial"
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor(0, 0, 0)
    run.bold = bold
    run.italic = italic


# --------------------------------------------------
# HYPERLINK
# --------------------------------------------------

def add_hyperlink(paragraph, text, url):
    """Add a clickable hyperlink to a Word paragraph."""

    if not url:
        return

    if not url.startswith(("https://", "http://")):
        url = "https://" + url

    part = paragraph.part

    relationship_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True
    )

    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), relationship_id)

    run = OxmlElement("w:r")
    properties = OxmlElement("w:rPr")

    color = OxmlElement("w:color")
    color.set(qn("w:val"), "000000")
    properties.append(color)

    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    properties.append(underline)

    run.append(properties)

    text_element = OxmlElement("w:t")
    text_element.text = text
    run.append(text_element)

    hyperlink.append(run)
    paragraph._p.append(hyperlink)


# --------------------------------------------------
# SECTION HEADINGS
# --------------------------------------------------

def add_section_heading(document, heading):

    paragraph = document.add_paragraph()

    set_compact_spacing(paragraph, after=3, before=8)

    paragraph.paragraph_format.keep_with_next = True

    run = paragraph.add_run(heading.upper())
    set_font(run, size=10, bold=True)

    p_pr = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")

    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "5")
    bottom.set(qn("w:space"), "1")
    bottom.set(qn("w:color"), "000000")

    borders.append(bottom)
    p_pr.append(borders)

    return paragraph


# --------------------------------------------------
# BULLETS
# --------------------------------------------------

def add_bullet(document, text):

    paragraph = document.add_paragraph(style="List Bullet")

    paragraph.paragraph_format.left_indent = Inches(0.20)
    paragraph.paragraph_format.first_line_indent = Inches(-0.11)

    set_compact_spacing(paragraph, after=1, before=0)

    paragraph.paragraph_format.keep_together = True

    run = paragraph.add_run(text)
    set_font(run, size=9.5)

    return paragraph


# --------------------------------------------------
# SKILLS
# --------------------------------------------------

def add_skill_category(document, category, skills):

    if not skills:
        return

    paragraph = document.add_paragraph()
    set_compact_spacing(paragraph, after=1)

    label = paragraph.add_run(f"{category}: ")
    set_font(label, size=9.5, bold=True)

    values = paragraph.add_run(", ".join(skills))
    set_font(values, size=9.5)


def organize_skills(skills):

    categories = {
        "Languages": [
            "JavaScript", "Python", "SQL"
        ],
        "Frontend": [
            "React.js", "React", "Redux", "React Query",
            "HTML5", "HTML", "CSS3", "CSS",
            "Bootstrap", "Tailwind CSS", "Vite"
        ],
        "Backend": [
            "Node.js", "Express.js", "REST APIs",
            "JWT Authentication", "JWT"
        ],
        "Databases & Caching": [
            "MongoDB", "MongoDB Atlas", "Redis", "MySQL"
        ],
        "Cloud & Tools": [
            "AWS", "Lambda", "CloudWatch", "EventBridge",
            "Git", "GitHub", "Postman"
        ]
    }

    result = {}
    assigned = set()

    for category, keywords in categories.items():

        matched = [
            skill for skill in skills
            if skill.lower() in {
                item.lower() for item in keywords
            }
            or (
                category == "Cloud & Tools"
                and skill.lower().startswith("aws")
            )
        ]

        if matched:
            result[category] = matched
            assigned.update(matched)

    remaining = [
        skill for skill in skills
        if skill not in assigned
        and skill.lower() not in {
            "mern stack",
            "full stack development",
            "vs code",
            "visual studio code"
        }
    ]

    if remaining:
        result["Additional Technologies"] = remaining

    return result


# --------------------------------------------------
# MAIN RESUME GENERATOR
# --------------------------------------------------

def generate_resume_docx(resume_data: dict, output_path: str):

    if not resume_data or not any(resume_data.values()):
        raise ValueError("Resume data is empty.")

    document = Document()

    # PAGE CONFIGURATION
    section = document.sections[0]

    section.top_margin = Inches(0.5)
    section.bottom_margin = Inches(0.5)
    section.left_margin = Inches(0.65)
    section.right_margin = Inches(0.65)

    # DEFAULT FONT
    normal = document.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(9.5)
    normal.font.color.rgb = RGBColor(0, 0, 0)

    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(1)
    normal.paragraph_format.line_spacing = 1.05

    # HEADER
    name = document.add_paragraph()
    name.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_compact_spacing(name, after=1)

    run = name.add_run(resume_data.get("name", ""))
    set_font(run, size=18, bold=True)

    # CONTACT DETAILS
    contact_items = [
        resume_data.get("phone", ""),
        resume_data.get("email", ""),
        resume_data.get("location", "")
    ]

    contact = document.add_paragraph()
    contact.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_compact_spacing(contact, after=1)

    run = contact.add_run(
        " | ".join(item for item in contact_items if item)
    )
    set_font(run, size=8)

    # LINKS
    links = document.add_paragraph()
    links.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_compact_spacing(links, after=3)

    if resume_data.get("linkedin"):
        add_hyperlink(
            links,
            "LinkedIn",
            resume_data["linkedin"]
        )

    if resume_data.get("linkedin") and resume_data.get("github"):
        links.add_run(" | ")

    if resume_data.get("github"):
        add_hyperlink(
            links,
            "GitHub",
            resume_data["github"]
        )

    # PROFESSIONAL SUMMARY
    if resume_data.get("summary"):

        add_section_heading(document, "Professional Summary")

        paragraph = document.add_paragraph()
        set_compact_spacing(paragraph)

        run = paragraph.add_run(resume_data["summary"])
        set_font(run, size=8.5)

    # TECHNICAL SKILLS
    skills = organize_skills(
        resume_data.get("skills", [])
    )

    if skills:

        add_section_heading(document, "Technical Skills")

        for category, values in skills.items():
            add_skill_category(
                document,
                category,
                values
            )

    # WORK EXPERIENCE
    experience = resume_data.get("experience", [])

    if experience:

        add_section_heading(document, "Work Experience")

        for job in experience:

            paragraph = document.add_paragraph()
            set_compact_spacing(paragraph, after=1)
            paragraph.paragraph_format.keep_with_next = True

            run = paragraph.add_run(
                f'{job.get("position", "")} | '
                f'{job.get("company", "")}'
            )
            set_font(run, size=8.5, bold=True)

            duration = job.get("duration", "")

            if duration:
                date_run = paragraph.add_run(
                    f" | {duration}"
                )
                set_font(date_run, size=8, italic=True)

            for description in job.get("description", []):
                add_bullet(document, description)

    # PROJECTS
    projects = resume_data.get("projects", [])

    if projects:

        add_section_heading(document, "Projects")

        for project in projects:

            paragraph = document.add_paragraph()
            set_compact_spacing(paragraph, after=1, before=2)
            paragraph.paragraph_format.keep_with_next = True

            run = paragraph.add_run(
                project.get("name", "")
            )
            set_font(run, size=8.5, bold=True)

            descriptions = project.get("description", [])

            if isinstance(descriptions, str):
                descriptions = [descriptions]

            for description in descriptions:
                add_bullet(document, description)

            technologies = project.get("technologies", [])

            if technologies:

                tech = document.add_paragraph()
                set_compact_spacing(tech, after=1)

                run = tech.add_run(
                    "Technologies: " + ", ".join(technologies)
                )
                set_font(run, size=8.5, italic=True)

    # EDUCATION
    education = resume_data.get("education", [])

    if education:

        add_section_heading(document, "Education")

        for item in education:

            paragraph = document.add_paragraph()
            set_compact_spacing(paragraph, after=1)

            run = paragraph.add_run(
                item.get("degree", "")
            )
            set_font(run, size=8.5, bold=True)

            details = [
                item.get("institution", ""),
                item.get("year", "")
            ]

            cgpa = item.get("cgpa", "")

            if cgpa:
                details.append(f"CGPA: {cgpa}")

            run = paragraph.add_run(
                "\n" + " | ".join(
                    value for value in details if value
                )
            )
            set_font(run, size=8)

    # CERTIFICATIONS
    if resume_data.get("certifications"):

        add_section_heading(document, "Certifications")

        for item in resume_data["certifications"]:
            add_bullet(document, item)

    # AWARDS
    if resume_data.get("awards"):

        add_section_heading(document, "Awards")

        for item in resume_data["awards"]:
            add_bullet(document, item)

    document.save(output_path)

    return output_path
