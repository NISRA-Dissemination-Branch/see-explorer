library(jsonlite)
library(dplyr)
library(V8)
library(readxl)

# Read configuration and extract meta file name ####

config_file <- readLines("src/config/config.js", warn = FALSE) %>%
  sub("export ", "", .) %>%
  paste(., collapse = "\n")

ctx <- V8::v8()
ctx$eval(config_file)
meta_name <- ctx$get("meta_name")

tables <- fromJSON(
  paste0("public/data/", meta_name, ".json")
)

last_run <- tables$last_run

current_time <- format(
  Sys.time(),
  "%Y-%m-%dT%H:%M:%OS3Z",
  tz = "UTC"
)

api_key <- "801aaca4bcf0030599c019f4efa8b89032e5e6aa1de4a629a7f7e9a86db7fb8c"


# Read required table codes from Excel ####

table_codes <- readxl::read_excel(
  "public/data/TEO_data.xlsx",
  sheet = "Visual catalogue"
) %>%
  pull(Dataset) %>%
  as.character() %>%
  trimws() %>%
  unique()

table_codes <- table_codes[
  !is.na(table_codes) &
    table_codes != ""
]


# Fetch dataset function ####

fetch_dataset <- function(matrix,
                          api_key,
                          label = NULL,
                          max_attempts = Inf,
                          wait_seconds = 2) {
  
  attempt <- 1
  
  repeat {
    
    result <- tryCatch(
      {
        
        url <- paste0(
          "https://ws-data.nisra.gov.uk/public/api.jsonrpc",
          "?data=%7B%22jsonrpc%22:%222.0%22,%22method%22:",
          "%22PxStat.Data.Cube_API.ReadDataset%22,",
          "%22params%22:%7B%22class%22:%22query%22,%22id%22:%5B%5D,",
          "%22dimension%22:%7B%7D,%22extension%22:%7B%22pivot%22:null,",
          "%22codes%22:false,%22language%22:%7B%22code%22:%22en%22%7D,",
          "%22format%22:%7B%22type%22:%22JSON-stat%22,",
          "%22version%22:%222.0%22%7D,%22matrix%22:%22",
          matrix,
          "%22%7D,%22version%22:%222.0%22%7D%7D&apiKey=",
          api_key
        )
        
        json_data <- fromJSON(txt = url)
        
        if ("error" %in% names(json_data)) {
          stop("API returned error field")
        }
        
        return(json_data)
        
      },
      error = function(e) {
        
        message(
          sprintf(
            "Error fetching %s (attempt %d): %s",
            ifelse(is.null(label), matrix, label),
            attempt,
            e$message
          )
        )
        
        return(NULL)
      }
    )
    
    if (!is.null(result)) {
      return(result)
    }
    
    attempt <- attempt + 1
    
    if (attempt > max_attempts) {
      stop("Max attempts reached without success.")
    }
    
    Sys.sleep(wait_seconds)
  }
}


# Get themes from Data Portal ####

data_portal_nav <- jsonlite::fromJSON(
  txt = paste0(
    "https://ws-data.nisra.gov.uk/public/api.jsonrpc",
    "?data=%7B%22jsonrpc%22:%222.0%22,%22method%22:%22",
    "PxStat.System.Navigation.Navigation_API.Read",
    "%22,%22params%22:%7B%22LngIsoCode%22:%22en%22%7D,%22id%22:1%7D"
  )
)

data_portal_structure <- data.frame(
  theme = character(),
  theme_code = numeric(),
  Subject = character(),
  subject_code = numeric(),
  product = character(),
  Product_code = character()
)

themes <- data_portal_nav$result$ThmValue
theme_codes <- data_portal_nav$result$ThmCode

for (i in seq_along(themes)) {
  
  subjects <-
    data_portal_nav$result$subject[[i]]$SbjValue
  
  subject_codes <-
    data_portal_nav$result$subject[[i]]$SbjCode
  
  for (j in seq_along(subjects)) {
    
    products <-
      data_portal_nav$result$subject[[i]]$product[[j]]$PrcValue
    
    product_codes <-
      data_portal_nav$result$subject[[i]]$product[[j]]$PrcCode
    
    for (k in seq_along(products)) {
      
      data_portal_structure <-
        data_portal_structure %>%
        bind_rows(
          data.frame(
            theme = themes[i],
            theme_code = theme_codes[i],
            Subject = subjects[j],
            subject_code = subject_codes[j],
            product = products[k],
            Product_code = product_codes[k]
          )
        )
    }
  }
}


# Get list of all tables from Data Portal ####

data_portal <- jsonlite::fromJSON(
  txt = paste0(
    "https://ws-data.nisra.gov.uk/public/api.restful/",
    "PxStat.Data.Cube_API.ReadCollection"
  )
)$link$item


# ---------------------------------------------------------
# KEEP ONLY TABLE CODES LISTED IN EXCEL
# ---------------------------------------------------------

data_portal <- data_portal %>%
  filter(extension$matrix %in% table_codes)


# Check which requested codes were found ####

portal_codes <- data_portal$extension$matrix

missing_codes <- setdiff(
  table_codes,
  portal_codes
)

if (length(missing_codes) > 0) {
  
  message(
    "The following table codes were not found in the Data Portal: ",
    paste(missing_codes, collapse = ", ")
  )
}


# Update metadata ####

tables$last_run <- current_time
tables$table_count <- nrow(data_portal)


# Start with an empty table list
# This ensures the JSON only contains tables listed in Excel

tables$tables <- list()


# Process selected Data Portal tables ####

for (i in seq_along(data_portal$label)) {
  
  time_var <- unlist(
    data_portal$role$time[i]
  )
  
  time_series <-
    data_portal$dimension[[time_var]]$category$index[[i]]
  
  matrix <-
    data_portal$extension$matrix[i]
  
  message(
    "Processing ",
    matrix,
    ": ",
    data_portal$label[i]
  )
  
  json_data <-
    fetch_dataset(
      matrix,
      api_key,
      data_portal$label[i]
    )$result
  
  subject <-
    json_data$extension$subject$value
  
  product_code <-
    json_data$extension$product$code
  
  
  # Clean table name ####
  
  name <- gsub(
    "\u2013",
    "-",
    data_portal$label[i],
    fixed = TRUE
  )
  
  if (name == "Life Expectancy at age 65") {
    name <- "Life Expectancy at Age 65"
  }
  
  if (name == "Births registered") {
    name <- "Births Registered"
  }
  
  
  # Find theme / subject / product ####
  
  theme <-
    data_portal_structure %>%
    filter(
      Product_code == product_code
    )
  
  
  # Exclude special themes ####
  
  if (
    theme$theme %in%
    c(
      "Wellbeing framework",
      "Making life better"
    )
  ) {
    next
  }
  
  
  # Add table metadata ####
  
  tables$tables[[matrix]] <- list(
    
    name = name,
    
    updated = as.Date(
      substr(
        data_portal$updated[i],
        1,
        10
      )
    ),
    
    categories =
      json_data$dimension,
    
    statistics =
      json_data$dimension$STATISTIC$category$label,
    
    time =
      time_var,
    
    time_series =
      time_series,
    
    theme =
      theme$theme,
    
    theme_code =
      theme$theme_code,
    
    subject =
      subject,
    
    subject_code =
      theme$subject_code,
    
    product =
      json_data$extension$product$value,
    
    product_code =
      product_code,
    
    rows =
      length(json_data$value)
  )
}


# Sort tables by matrix code ####

tables$tables <-
  tables$tables[
    order(
      names(tables$tables)
    )
  ]


# Write JSON ####

write_json(
  tables,
  paste0(
    "public/data/",
    meta_name,
    ".json"
  ),
  auto_unbox = TRUE,
  pretty = TRUE
)