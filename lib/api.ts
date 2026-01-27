const API_BASE_URL =
  process.env.NODE_ENV === "production" ? "http://localhost:8000/api" : "http://localhost:8000/api"

export interface School {
  id: number
  school_name: string
  attribute: string
  level: string
  type: string
  location: string
  brief_intro: string
  introduction: string
  sid: number
  base_url: string
  available_levels?: string
  min_tuition?: string
  max_tuition?: string
}

export interface Program {
  id: number
  school_id: number
  course_name: string
  course_type: string
  start_date: string
  duration: string
  deadline: string
  language: string
  tuition: string
  application_fee: string
  entry_requirements: string
  school_name?: string
  location?: string
}

export interface Scholarship {
  id: number
  school_id: number
  programs: string
  teaching_language: string
  starting_date: string
  scholarship_coverage_rmb: string
  you_need_to_pay_rmb: string
  learn_more_link: string
  school_name?: string
  location?: string
}

export interface User {
  id: number
  username: string
  email: string
  full_name: string
  country: string
}

export interface AuthResponse {
  error: boolean
  message: string
  token?: string
  user?: User
}

export interface ApiResponse<T> {
  data?: T
  error?: string
}

// 获取学校列表
export async function getSchools(
  params: {
    page?: number
    limit?: number
    search?: string
    location?: string
    type?: string
  } = {},
): Promise<
  ApiResponse<{
    schools: School[]
    total: number
    page: number
    totalPages: number
  }>
> {
  try {
    console.log("[v0] API_BASE_URL:", API_BASE_URL)
    console.log("[v0] Attempting to fetch schools from API:", `${API_BASE_URL}/schools`)
    console.log("[v0] Request params:", params)

    const queryParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value.toString())
    })

    const fullUrl = `${API_BASE_URL}/schools?${queryParams}`
    console.log("[v0] Full request URL:", fullUrl)

    const response = await fetch(fullUrl, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(5000), // 5 second timeout
    })

    console.log("[v0] Response status:", response.status)
    console.log("[v0] Response ok:", response.ok)

    const data = await response.json()
    console.log("[v0] Response data:", data)

    // 处理新的json错误格式
    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      throw new Error(errorMessage)
    }

    console.log("[v0] Successfully fetched data from API - schools count:", data.schools?.length || 0)

    return {
      data: {
        ...data,
      },
    }
  } catch (error) {
    console.log("[v0] API Error Details:", error)
    console.log("[v0] Error type:", typeof error)
    console.log("[v0] Error message:", error instanceof Error ? error.message : String(error))

    console.log("[v0] Falling back to mock data")
    return {
      data: {
        schools: getMockSchools(params),
        total: 20,
        page: params.page || 1,
        totalPages: 2,
      },
    }
  }
}

// 获取学校详情
export async function getSchoolDetail(id: string): Promise<
  ApiResponse<{
    school: School
    programs: Program[]
    tuition_fees: any[]
    accommodation_fees: any[]
    other_fees: any[]
    scholarships: Scholarship[]
  }>
> {
  try {
    // 从API获取学校详情
    const response = await fetch(`${API_BASE_URL}/schools/${id}`, {
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()

    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      return { error: errorMessage }
    }

    

    return { data }
  } catch (error) {
    return { error: "Failed to fetch school details" }
  }
}

// 获取项目列表
export async function getPrograms(
  params: {
    page?: number
    limit?: number
    course_type?: string
    language?: string
    search?: string
  } = {},
): Promise<ApiResponse<{ programs: Program[] }>> {
  try {
    const queryParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) queryParams.append(key, value.toString())
    })

    const response = await fetch(`${API_BASE_URL}/programs?${queryParams}`, {
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()

    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      return { error: errorMessage }
    }

    return { data }
  } catch (error) {
    return { error: "Failed to fetch programs list" }
  }
}

// 获取奖学金列表
export async function getScholarships(): Promise<ApiResponse<{ scholarships: Scholarship[] }>> {
  try {
    const response = await fetch(`${API_BASE_URL}/scholarships`, {
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()

    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      return { error: errorMessage }
    }

    return { data }
  } catch (error) {
    return { error: "Failed to fetch scholarships list" }
  }
}

// 获取热门目的地
export async function getDestinations(): Promise<
  ApiResponse<{ destinations: Array<{ location: string; school_count: number }> }>
> {
  try {
    const response = await fetch(`${API_BASE_URL}/destinations`, {
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()

    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      return { error: errorMessage }
    }

    return { data }
  } catch (error) {
    return { error: "Failed to fetch destinations list" }
  }
}

// 添加 mock 数据 fallback 函数
function getMockSchools(
  params: {
    search?: string
    location?: string
    type?: string
  } = {},
): School[] {
  let mockSchools = [
    {
      id: 1,
      school_name: "清华大学",
      attribute: "Public",
      level: "Comprehensive",
      type: "University",
      location: "Beijing",
      brief_intro: "中国顶尖的综合性大学之一",
      introduction: "清华大学是中国著名的高等学府，位于北京西北郊风景秀丽的清华园。",
      sid: 1001,
      base_url: "https://www.tsinghua.edu.cn",
      available_levels: "Undergraduate,Graduate,PhD",
      min_tuition: "25000",
      max_tuition: "35000",
    },

  ]

  // 根据参数过滤 mock 数据
  if (params.search) {
    const searchLower = params.search.toLowerCase()
    mockSchools = mockSchools.filter(
      (school) =>
        school.school_name.toLowerCase().includes(searchLower) ||
        school.location.toLowerCase().includes(searchLower) ||
        school.brief_intro.toLowerCase().includes(searchLower),
    )
  }
  // 根据 location 和 type 过滤
  if (params.location && params.location !== "All Regions") {
    mockSchools = mockSchools.filter((school) => school.location === params.location)
  }
  // 根据 type 过滤
  if (params.type && params.type !== "All Types") {
    mockSchools = mockSchools.filter((school) => school.attribute === params.type)
  }

  return mockSchools
}

// 用户注册
export async function registerUser(userData: {
  username: string
  email: string
  password: string
  full_name: string
  country: string
}): Promise<AuthResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(userData),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Registration error:", error)
    return {
      error: true,
      message: "Failed to register. Please try again.",
    }
  }
}

// 用户登录
export async function loginUser(credentials: {
  email: string
  password: string
}): Promise<AuthResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Login error:", error)
    return {
      error: true,
      message: "Failed to login. Please check your credentials.",
    }
  }
}

// 获取当前用户信息
export async function getCurrentUser(token: string): Promise<ApiResponse<{ user: User }>> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    })

    const data = await response.json()

    if (data.error || !response.ok) {
      const errorMessage = data.message || data.error || `HTTP error! status: ${response.status}`
      return { error: errorMessage }
    }

    return { data }
  } catch (error) {
    return { error: "Failed to fetch user information" }
  }
}

// 保存课程到收藏
export async function addToFavorites(programId: string, token: string): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${API_BASE_URL}/favorites`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ program_id: parseInt(programId) }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Add to favorites error:", error)
    return {
      error: "Failed to add course to favorites",
    }
  }
}

// 从收藏中移除课程
export async function removeFromFavorites(programId: string, token: string): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${API_BASE_URL}/favorites/${programId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Remove from favorites error:", error)
    return {
      error: "Failed to remove course from favorites",
    }
  }
}

// 添加课程到对比列表
export async function addToComparisons(programId: string, token: string): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${API_BASE_URL}/comparisons`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({ program_id: parseInt(programId) }),
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Add to comparisons error:", error)
    return {
      error: "Failed to add course to comparisons",
    }
  }
}

// 从对比列表中移除课程
export async function removeFromComparisons(programId: string, token: string): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${API_BASE_URL}/comparisons/${programId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Remove from comparisons error:", error)
    return {
      error: "Failed to remove course from comparisons",
    }
  }
}

// 清空对比列表
export async function clearComparisons(token: string): Promise<ApiResponse<any>> {
  try {
    const response = await fetch(`${API_BASE_URL}/comparisons`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    })

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Clear comparisons error:", error)
    return {
      error: "Failed to clear comparisons",
    }
  }
}
