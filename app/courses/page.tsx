"use client"
//课程列表页

import { useState, useEffect } from "react"
import { Search, Filter, GraduationCap, Globe } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Slider } from "@/components/ui/slider"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { CourseCard } from "@/components/course-card"
import { Navigation } from "@/components/navigation"
import { useAuth } from "@/components/auth-provider"
import { useRouter } from "next/navigation"
import Link from "next/link"

// API base URL from environment
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// 课程筛选过滤器
const courseTypes = ["All Types", "Non-degree", "Bachelor", "Master", "Doctoral", "Associate"]
const durations = ["All Durations", "1 year", "2 years", "3 years", "4 years", "5+ years"]

export default function CoursesPage() {
  const { user, saveCourse, addToComparison } = useAuth()
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCourseType, setSelectedCourseType] = useState("All Types")
  const [selectedDuration, setSelectedDuration] = useState("All Durations")
  const [feeRange, setFeeRange] = useState([0, 100000])
  const [sortBy, setSortBy] = useState("relevance")

  const [courses, setCourses] = useState([])
  const [totalCourses, setTotalCourses] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(50) // 一次显示限制
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // 从 API 获取课程数据
  useEffect(() => {
    const fetchCourses = async () => {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({
          search: searchQuery,
          course_type: selectedCourseType !== "All Types" ? selectedCourseType : '',
          duration: selectedDuration !== "All Durations" ? selectedDuration : '',
          language: '', // Add if needed
          page: page.toString(),
          limit: limit.toString(),
        })

        // 如果后端支持，请添加更多过滤器(例如，主题、国家、费用)
        // 注意:后端可能需要扩展以处理费用范围、主题和国家
        // 非用范围，需要后端支持

        const response = await fetch(`${API_URL}/api/programs?${params.toString()}`)
        if (!response.ok) throw new Error('Failed to fetch courses')
        const data = await response.json()

        // 从学费字符串中提取金额的函数
        const extractFee = (tuitionString: string) => {
          if (!tuitionString) return 0;
          // 匹配数字部分，包括逗号
          const match = tuitionString.match(/\d{1,3}(,\d{3})*/);
          if (match) {
            // 移除逗号并转换为数字
            return parseInt(match[0].replace(/,/g, '')) || 0;
          }
          return 0;
        };

        // 将后端数据映射到前端课程结构
        const mappedCourses = data.programs.map(course => ({
          id: course.id,
          title: course.course_name,
          university: course.school_name,
          location: course.location,
          country: course.location.split(', ')[1] || '', // 假设位置格式为 "城市, 国家"
          level: course.course_type,
          subject: '', 
          duration: course.duration,
          fee: extractFee(course.tuition),
          currency: 'RMB', // 假设为人民币
          rating: 4.5, // 评分
          reviews: 100, // 评论
          description: course.entry_requirements?.slice(0, 100) + '...', // 
          startDate: course.start_date,
          applicationDeadline: course.deadline,
          requirements: course.entry_requirements?.split('\n') || [],
        }))

        setCourses(mappedCourses)
        setTotalCourses(data.total || mappedCourses.length) // 如果后端提供总数
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchCourses()
  }, [searchQuery, selectedCourseType, selectedDuration, feeRange, page]) // 依赖项 触发重新获取

  // 渲染层排序方式
  const sortedCourses = [...courses].sort((a, b) => {
    switch (sortBy) {
      case "fee-low":
        return a.fee - b.fee
      case "fee-high":
        return b.fee - a.fee
      case "rating":
        return b.rating - a.rating
      case "name":
        return a.title.localeCompare(b.title)
      default:
        return 0
    }
  })

  // 快速筛选状态
  const [quickFilters, setQuickFilters] = useState({
    scholarships: false,
    english: false,
    online: false
  });

  // 处理快速筛选变化
  const handleQuickFilterChange = (filter: string) => {
    setQuickFilters(prev => ({
      ...prev,
      [filter]: !prev[filter as keyof typeof prev]
    }));
  };

  // 综合过滤器
  const filteredCourses = sortedCourses
    .filter(course => course.fee >= feeRange[0] && course.fee <= feeRange[1])
    .filter(course => {
      // 快速筛选逻辑
      if (quickFilters.scholarships) {
        // 这里可以添加奖学金筛选逻辑，暂时假设所有课程都有奖学金
      }
      if (quickFilters.english) {
        // 这里可以添加英语授课筛选逻辑，暂时假设所有课程都用英语授课
      }
      if (quickFilters.online) {
        // 这里可以添加在线课程筛选逻辑，暂时假设所有课程都有在线选项
      }
      return true;
    });

  // 处理器
  const handleSaveCourse = (courseId: number) => {
    if (user) {
      saveCourse(courseId.toString())
    } else {
      router.push("/auth/signin")
    }
  }

  const handleCompareCourse = (courseId: number) => {
    if (user) {
      addToComparison(courseId.toString())
    } else {
      router.push("/auth/signin")
    }
  }

  const handleViewDetails = (courseId: number) => {
    router.push(`/courses/${courseId}`)
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 标题 */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold font-serif mb-2">Find Your Perfect Course</h1>
          <p className="text-muted-foreground">Discover thousands of courses from top universities worldwide</p>
        </div>

        {/* 搜索栏（未更改） */}
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search for courses, universities, or subjects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12 text-lg"
            />
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* 过滤器侧边栏 */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <div className="lg:hidden mb-4">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="w-full bg-transparent">
                      <Filter className="h-4 w-4 mr-2" />
                      Filters
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-80">
                    <SheetHeader>
                      <SheetTitle>Filter Courses</SheetTitle>
                      <SheetDescription>Refine your search to find the perfect course</SheetDescription>
                    </SheetHeader>
                    <FilterContent
                      selectedCourseType={selectedCourseType}      
                      setSelectedCourseType={setSelectedCourseType}   
                      selectedDuration={selectedDuration}   
                      setSelectedDuration={setSelectedDuration}  
                      feeRange={feeRange}
                      setFeeRange={setFeeRange}
                      quickFilters={quickFilters}
                      handleQuickFilterChange={handleQuickFilterChange}
                    />
                  </SheetContent>
                </Sheet>
              </div>

              <div className="hidden lg:block">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Filter className="h-4 w-4 mr-2" />
                      Filters
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <FilterContent
                      selectedCourseType={selectedCourseType}
                      setSelectedCourseType={setSelectedCourseType}
                      selectedDuration={selectedDuration}
                      setSelectedDuration={setSelectedDuration}
                      feeRange={feeRange}
                      setFeeRange={setFeeRange}
                      quickFilters={quickFilters}
                      handleQuickFilterChange={handleQuickFilterChange}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-3">
            {/* Results Header */}
            <div className="flex items-center justify-between mb-6">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">Most Relevant</SelectItem>
                  <SelectItem value="rating">Highest Rated</SelectItem>
                  <SelectItem value="fee-low">Lowest Fee</SelectItem>
                  <SelectItem value="fee-high">Highest Fee</SelectItem>
                  <SelectItem value="name">Name A-Z</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Course Cards */}
            {loading ? (
              <div className="text-center py-12">Loading...</div> // Replace with Loading component
            ) : error ? (
              <div className="text-center py-12 text-red-600">{error}</div>
            ) : (
              <div className="space-y-6">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onSave={handleSaveCourse}
                    onCompare={handleCompareCourse}
                    onViewDetails={handleViewDetails}
                    isInComparison={user?.comparedCourses?.includes(course.id.toString()) || false}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {!loading && totalCourses > 0 && (
              <div className="mt-8">
                <div className="flex justify-between items-center">
                  <p className="text-sm text-muted-foreground">
                    Showing {filteredCourses.length} of {totalCourses} courses
                  </p>
                  <div className="flex space-x-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setPage(prev => Math.max(1, prev - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <span className="flex items-center px-3 py-1 text-sm border rounded-md">
                      Page {page} of {Math.ceil(totalCourses / limit)}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setPage(prev => prev + 1)}
                      disabled={filteredCourses.length < limit}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* No Results */}
            {!loading && filteredCourses.length === 0 && (
              <div className="text-center py-12">
                <GraduationCap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No courses found</h3>
                <p className="text-muted-foreground mb-4">Try adjusting your search criteria or filters</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("")
                    setSelectedCourseType("All Types")
                    setSelectedDuration("All Durations")
                    setFeeRange([0, 100000])
                  }}
                >
                  Clear All Filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Filter Content Component (unchanged)
function FilterContent({
  selectedCourseType,
  setSelectedCourseType,
  selectedDuration,
  setSelectedDuration,
  feeRange,
  setFeeRange,
  quickFilters,
  handleQuickFilterChange,
}: {
  selectedCourseType: string
  setSelectedCourseType: (value: string) => void
  selectedDuration: string
  setSelectedDuration: (value: string) => void
  feeRange: number[]
  setFeeRange: (value: number[]) => void
  quickFilters: { scholarships: boolean; english: boolean; online: boolean }
  handleQuickFilterChange: (filter: string) => void
}) {
  return (
    <div className="space-y-6">
      {/* Course Type Filter */}
      <div className="space-y-3">
        <h4 className="font-medium">Course Type</h4>
        <Select value={selectedCourseType} onValueChange={setSelectedCourseType}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {courseTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Duration Filter */}
      <div className="space-y-3">
        <h4 className="font-medium">Duration</h4>
        <Select value={selectedDuration} onValueChange={setSelectedDuration}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {durations.map((duration) => (
              <SelectItem key={duration} value={duration}>
                {duration}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Fee Range Filter */}
      <div className="space-y-3">
        <h4 className="font-medium">Annual Fee Range</h4>
        <div className="px-2">
          <Slider value={feeRange} onValueChange={setFeeRange} max={100000} min={0} step={5000} className="w-full" />
          <div className="flex justify-between text-sm text-muted-foreground mt-2">
            <span>${feeRange[0].toLocaleString()}</span>
            <span>${feeRange[1].toLocaleString()}</span>
          </div>
        </div>
      </div>

      <Separator />

      {/* Quick Filters */}
      <div className="space-y-3">
        <h4 className="font-medium">Quick Filters</h4>
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="scholarships" 
              checked={quickFilters.scholarships}
              onCheckedChange={() => handleQuickFilterChange('scholarships')}
            />
            <label htmlFor="scholarships" className="text-sm">
              Scholarships Available
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="english" 
              checked={quickFilters.english}
              onCheckedChange={() => handleQuickFilterChange('english')}
            />
            <label htmlFor="english" className="text-sm">
              Taught in English
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="online" 
              checked={quickFilters.online}
              onCheckedChange={() => handleQuickFilterChange('online')}
            />
            <label htmlFor="online" className="text-sm">
              Online Options
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}
