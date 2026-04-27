/**
 * controllers/courseController.js
 * ─────────────────────────────────────────────────────────────
 * Handles course search and CSV upload.
 *
 * ENDPOINTS
 *   GET  /api/courses             → getCourses (search + pagination)
 *   POST /api/courses/upload      → uploadCourses (CSV → MongoDB)
 *   GET  /api/courses/:id         → getCourseById
 * ─────────────────────────────────────────────────────────────
 */

const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const Course = require('../models/Course');
const { getCache, setCache, delCache } = require('../config/redis');
const { emitCourseUploadEvent } = require('../services/kafka');
const logger = require('../services/logger');

// ── Helper: parse boolean from CSV string ─────────────────────
const parseBool = (val) =>
  typeof val === 'string' ? val.trim().toLowerCase() === 'yes' || val.trim().toLowerCase() === 'true' : Boolean(val);

// ── Helper: parse array from comma-separated CSV string ───────
const parseArray = (val) =>
  typeof val === 'string' && val.trim()
    ? val.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

// ── Helper: safe number parse ─────────────────────────────────
const parseNum = (val, fallback = 0) => {
  const n = Number(val);
  return isNaN(n) ? fallback : n;
};

// ── Map a raw CSV row to Course model fields ──────────────────
const mapRowToCourse = (row) => ({
  course_id:                        row['Unique ID']?.trim() || `course_${Date.now()}_${Math.random()}`,
  title:                            row['Course Name']?.trim(),
  courseCode:                       row['Course Code']?.trim(),
  universityCode:                   row['University Code']?.trim(),
  universityName:                   row['University Name']?.trim(),
  category:                         row['Discipline/Major']?.trim() || row['Department/School']?.trim(),
  description:                      row['Overview/Description']?.trim(),
  summary:                          row['Summary']?.trim(),
  courseLevel:                      row['Course Level']?.trim() || 'Undergraduate',
  instructor:                       row['Professor Name']?.trim(),
  instructorEmail:                  row['Professor Email']?.trim(),
  officeLocation:                   row['Office Location']?.trim(),
  duration:                         parseNum(row['Duration (Months)']),
  credits:                          parseNum(row['Credits']),
  languageOfInstruction:            row['Language of Instruction']?.trim() || 'English',
  attendanceType:                   row['Attendance Type']?.trim() || 'Full-time',
  firstYearTuitionFee:              parseNum(row['1st Year Tuition Fee']),
  totalTuitionFee:                  parseNum(row['Total Tuition Fee']),
  tuitionFeeCurrency:               row['Tuition Fee Currency']?.trim() || 'USD',
  applicationFeeAmount:             parseNum(row['Application Fee Amount']),
  applicationFeeCurrency:           row['Application Fee Currency']?.trim() || 'USD',
  applicationFeeWaived:             parseBool(row['Application Fee Waived (Yes/No)']),
  prerequisites:                    parseArray(row['Prerequisites (comma-separated)']),
  learningOutcomes:                 parseArray(row['Learning Outcomes (comma-separated)']),
  keywords:                         parseArray(row['Keywords (comma-separated)']),
  assessmentMethods:                parseArray(row['Assessment Methods (comma-separated)']),
  teachingMethodology:              row['Teaching Methodology']?.trim(),
  requiredApplicationMaterials:     row['Required Application Materials']?.trim(),
  minimumIELTSScore:                parseNum(row['Minimum IELTS Score']) || undefined,
  minimumTOEFLScore:                parseNum(row['Minimum TOEFL Score']) || undefined,
  minimumPTEScore:                  parseNum(row['Minimum PTE Score']) || undefined,
  minimumDuolingoScore:             parseNum(row['Minimum Duolingo Score']) || undefined,
  greRequired:                      parseBool(row['GRE Required (Yes/No)']),
  greScore:                         row['GRE Score']?.trim(),
  gmatRequired:                     parseBool(row['GMAT Required (Yes/No)']),
  gmatScore:                        row['GMAT Score']?.trim(),
  satRequired:                      parseBool(row['SAT Required (Yes/No)']),
  satScore:                         row['SAT Score']?.trim(),
  actRequired:                      parseBool(row['ACT Required (Yes/No)']),
  actScore:                         row['ACT Score']?.trim(),
  openForIntake:                    row['Open for Intake (Year/Semester)']?.trim(),
  admissionOpenYears:               row['Admission Open Years']?.trim() || '',
  domesticApplicationDeadline:      row['Domestic Application Deadline']?.trim() || '',
  internationalApplicationDeadline: row['International Application Deadline']?.trim() || '',
  ftRanking2024:                    parseNum(row['FT Ranking 2024']) || undefined,
  acceptanceRate:                   parseNum(row['Acceptance Rate']) || undefined,
  partnerCourse:                    parseBool(row['Partner Course (Yes/No)']),
  courseUrl:                        row['Course URL']?.trim() || '',
  syllabusUrl:                      row['Syllabus URL']?.trim() || '',
  twelfthGradeRequirement:          row['12th Grade Requirement']?.trim(),
  undergraduateDegreeRequirement:   row['Undergraduate Degree Requirement']?.trim(),
  waiverOptions:                    row['Waiver Options']?.trim(),
});

// ─────────────────────────────────────────────────────────────
// GET /api/courses
// Search by keyword, filter by category/level, paginate results.
// ─────────────────────────────────────────────────────────────
const getCourses = async (req, res, next) => {
  try {
    const {
      search = '',
      category,
      level,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      order = 'desc',
    } = req.query;

    // ── Build a stable cache key from query params ─────────────
    const cacheKey = `courses:${JSON.stringify({ search, category, level, page, limit, sortBy, order })}`;

    // ── 1. Check Redis cache ───────────────────────────────────
    const cached = await getCache(cacheKey);
    if (cached) {
      logger.debug(`[Cache HIT] ${cacheKey}`);
      return res.status(200).json({ ...cached, cached: true });
    }

    // ── 2. Build MongoDB query ─────────────────────────────────
    const filter = {};

    if (search && search.trim()) {
      // MongoDB full-text search (uses the CourseTextIndex)
      filter.$text = { $search: search.trim() };
    }

    if (category) filter.category = { $regex: category, $options: 'i' };
    if (level)    filter.courseLevel = level;

    const skip    = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const sortDir = order === 'asc' ? 1 : -1;

    // ── 3. Execute query ───────────────────────────────────────
    const [courses, total] = await Promise.all([
      Course.find(filter)
        .sort({ [sortBy]: sortDir })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .lean(),          // .lean() returns plain JS objects (faster)
      Course.countDocuments(filter),
    ]);

    const result = {
      success: true,
      total,
      page: parseInt(page, 10),
      totalPages: Math.ceil(total / parseInt(limit, 10)),
      count: courses.length,
      courses,
    };

    // ── 4. Store in Redis cache ────────────────────────────────
    await setCache(cacheKey, result);
    logger.debug(`[Cache MISS → SET] ${cacheKey}`);

    res.status(200).json({ ...result, cached: false });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────
// POST /api/courses/upload  (protected)
// Parse CSV and upsert courses into MongoDB.
// ─────────────────────────────────────────────────────────────
const uploadCourses = async (req, res, next) => {
  // Multer stores file at req.file
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No CSV file provided.' });
  }

  const filePath = req.file.path;
  const rows = [];
  const parseErrors = [];

  try {
    // ── 1. Parse CSV ───────────────────────────────────────────
    await new Promise((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv({ skipEmptyLines: true, trim: true }))
        .on('data', (row) => {
          try {
            rows.push(mapRowToCourse(row));
          } catch (err) {
            parseErrors.push({ row, error: err.message });
          }
        })
        .on('end', resolve)
        .on('error', reject);
    });

    if (rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'CSV file is empty or has no valid rows.',
        parseErrors,
      });
    }

    // ── 2. Upsert into MongoDB (update if course_id exists) ────
    const ops = rows.map((doc) => ({
      updateOne: {
        filter: { course_id: doc.course_id },
        update: { $set: doc },
        upsert: true,
      },
    }));

    const bulkResult = await Course.bulkWrite(ops, { ordered: false });

    // ── 3. Invalidate course cache ─────────────────────────────
    // Simple approach: delete all cache keys matching "courses:*"
    // In production use Redis SCAN pattern matching.
    await delCache('courses:all');

    // ── 4. Emit Kafka event (async processing concept) ─────────
    await emitCourseUploadEvent(req.file.filename, req.admin?._id, filePath);

    logger.info(
      `[Upload] CSV processed: ${bulkResult.upsertedCount} inserted, ${bulkResult.modifiedCount} updated, ${parseErrors.length} parse errors`
    );

    res.status(200).json({
      success: true,
      message: 'CSV uploaded and processed successfully.',
      stats: {
        totalRows: rows.length,
        inserted: bulkResult.upsertedCount,
        updated: bulkResult.modifiedCount,
        parseErrors: parseErrors.length,
      },
      ...(parseErrors.length > 0 ? { parseErrors } : {}),
    });
  } catch (err) {
    next(err);
  } finally {
    // ── 5. Clean up temp file ──────────────────────────────────
    fs.unlink(filePath, (unlinkErr) => {
      if (unlinkErr) logger.warn(`[Upload] Failed to delete temp file: ${filePath}`);
    });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /api/courses/:id
// ─────────────────────────────────────────────────────────────
const getCourseById = async (req, res, next) => {
  try {
    const cacheKey = `course:${req.params.id}`;

    const cached = await getCache(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, course: cached, cached: true });
    }

    const course = await Course.findById(req.params.id).lean();

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    await setCache(cacheKey, course);
    res.status(200).json({ success: true, course, cached: false });
  } catch (err) {
    next(err);
  }
};

module.exports = { getCourses, uploadCourses, getCourseById };
