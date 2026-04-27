/**
 * models/Course.js
 * ─────────────────────────────────────────────────────────────
 * Mongoose schema for courses uploaded via CSV.
 *
 * Fields mirror the CSV template headers used in the frontend
 * admin dashboard so uploads map 1-to-1 to documents.
 *
 * Full-text search index on title + description + category
 * powers the GET /api/courses?search= endpoint.
 * ─────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    // ── Core identifiers ──────────────────────────────────────
    course_id: {
      type: String,
      required: [true, 'course_id (Unique ID) is required'],
      unique: true,
      trim: true,
      index: true,
    },

    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      maxlength: [300, 'Title must be ≤ 300 characters'],
    },

    courseCode: {
      type: String,
      trim: true,
    },

    // ── University reference ──────────────────────────────────
    universityCode: {
      type: String,
      trim: true,
      index: true,
    },

    universityName: {
      type: String,
      trim: true,
    },

    // ── Academic details ──────────────────────────────────────
    category: {
      type: String,           // disciplineMajor / department
      trim: true,
      index: true,
    },

    description: {
      type: String,           // overviewDescription
      trim: true,
    },

    summary: { type: String, trim: true },

    courseLevel: {
      type: String,
      enum: ['Undergraduate', 'Postgraduate', 'Doctorate', 'Diploma', 'Certificate'],
      default: 'Undergraduate',
    },

    // ── Instructor / Professor ────────────────────────────────
    instructor: {
      type: String,           // professorName
      trim: true,
    },

    instructorEmail: { type: String, trim: true },
    officeLocation: { type: String, trim: true },

    // ── Duration & credits ────────────────────────────────────
    duration: {
      type: Number,           // durationMonths
      min: [0, 'Duration cannot be negative'],
    },

    credits: { type: Number, min: 0 },

    // ── Language & attendance ─────────────────────────────────
    languageOfInstruction: { type: String, default: 'English', trim: true },

    attendanceType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Online'],
      default: 'Full-time',
    },

    // ── Fees ─────────────────────────────────────────────────
    firstYearTuitionFee: { type: Number, default: 0, min: 0 },
    totalTuitionFee:     { type: Number, default: 0, min: 0 },
    tuitionFeeCurrency:  { type: String, default: 'USD', trim: true },

    applicationFeeAmount:   { type: Number, default: 0, min: 0 },
    applicationFeeCurrency: { type: String, default: 'USD', trim: true },
    applicationFeeWaived:   { type: Boolean, default: false },

    // ── Requirements ─────────────────────────────────────────
    prerequisites:              [String],
    learningOutcomes:           [String],
    keywords:                   [String],
    assessmentMethods:          [String],
    requiredApplicationMaterials: { type: String, trim: true },

    // ── Language test scores ──────────────────────────────────
    minimumIELTSScore:     { type: Number, min: 0 },
    minimumTOEFLScore:     { type: Number, min: 0 },
    minimumPTEScore:       { type: Number, min: 0 },
    minimumDuolingoScore:  { type: Number, min: 0 },

    // ── Standardised tests ───────────────────────────────────
    greRequired:  { type: Boolean, default: false },
    greScore:     String,
    gmatRequired: { type: Boolean, default: false },
    gmatScore:    String,
    satRequired:  { type: Boolean, default: false },
    satScore:     String,
    actRequired:  { type: Boolean, default: false },
    actScore:     String,

    // ── Deadlines & intake ───────────────────────────────────
    openForIntake:                    String,
    admissionOpenYears:               String,
    domesticApplicationDeadline:      String,
    internationalApplicationDeadline: String,

    // ── Rankings & misc ──────────────────────────────────────
    ftRanking2024:   Number,
    acceptanceRate:  Number,
    partnerCourse:   { type: Boolean, default: false },
    courseUrl:       { type: String, trim: true },
    syllabusUrl:     { type: String, trim: true },
    teachingMethodology: { type: String, trim: true },
  },
  {
    timestamps: true, // createdAt, updatedAt
  }
);

// ── Full-text search index ────────────────────────────────────
// Enables MongoDB text search: { $text: { $search: keyword } }
courseSchema.index(
  {
    title: 'text',
    description: 'text',
    category: 'text',
    universityName: 'text',
    keywords: 'text',
    summary: 'text',
  },
  { name: 'CourseTextIndex' }
);

module.exports = mongoose.model('Course', courseSchema);
