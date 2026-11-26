library(jsonlite)
library(dplyr)
library(V8)
library(readxl)

# Read configuration and extract meta file name ####

config_file <- readLines(
  "src/config/config.js",
  warn = FALSE
) %>%
  sub("export ", "", .) %>%
  paste(., collapse = "\n")

ctx <- V8::v8()
ctx$eval(config_file)
meta_name <- ctx$get("meta_name")

# Read existing metadata ####

tables <- fromJSON(
  paste0(
    "public/data/",
    meta_name,
    ".json"
  )
)

last_run <- tables$last_run

current_time <- format(
  Sys.time(),
  "%Y-%m-%dT%H:%M:%OS3Z",
  tz = "UTC"
)

api_key <- "801aaca4bcf0030599c019f4efa8b89032e5e6aa1de4a629a7f7e9a86db7fb8c"


# Read dashboard catalogue from Excel ####

catalogue <- readxl::read_excel(
  "public/data/TEO_data.xlsx",
  sheet = "Visual catalogue"
) %>%
  transmute(
    matrix = trimws(as.character(Dataset)),
    theme = trimws(as.character(Theme)),
    topic = trimws(as.character(`Dashboard page topic`))
  ) %>%
  filter(
    !is.na(matrix),
    matrix != ""
  )


# Get unique list of required table codes ####

table_codes <- unique(catalogue$matrix)


# Fetch dataset function ####

fetch_dataset <- function(
    matrix,
    api_key,
    label = NULL,
    max_attempts = Inf,
    wait_seconds = 2
) {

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

        json_data <- fromJSON(
          txt = url
        )

        if ("error" %in% names(json_data)) {
          stop("API returned error field")
        }

        return(json_data)

      },

      error = function(e) {

        message(
          sprintf(
            "Error fetching %s (attempt %d): %s",
            ifelse(
              is.null(label),
              matrix,
              label
            ),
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
      stop(
        "Max attempts reached without success."
      )
    }


    Sys.sleep(wait_seconds)
  }
}


# Get list of all tables from Data Portal ####

data_portal <- jsonlite::fromJSON(
  txt = paste0(
    "https://ws-data.nisra.gov.uk/public/api.restful/",
    "PxStat.Data.Cube_API.ReadCollection"
  )
)$link$item


# Keep only tables listed in Excel ####

data_portal <- data_portal %>%
  filter(
    extension$matrix %in% table_codes
  )


# Check which requested codes were found ####

portal_codes <- unique(
  data_portal$extension$matrix
)

missing_codes <- setdiff(
  table_codes,
  portal_codes
)


# Report number of tables ####

message(
  "Tables requested: ",
  length(table_codes)
)

message(
  "Tables found: ",
  length(
    intersect(
      table_codes,
      portal_codes
    )
  )
)

message(
  "Tables not found: ",
  length(missing_codes)
)


if (length(missing_codes) > 0) {

  message(
    "The following table codes were not found in the Data Portal: ",
    paste(
      missing_codes,
      collapse = ", "
    )
  )
}


# Update metadata ####

tables$last_run <- current_time

tables$table_count <- nrow(
  data_portal
)


# Start with an empty table list ####
#
# This ensures that the finished JSON only contains
# datasets contained in the Excel catalogue.

tables$tables <- list()


# Process selected Data Portal tables ####

for (i in seq_along(data_portal$label)) {


  # Get matrix/table code ####

  matrix <-
    data_portal$extension$matrix[i]


  # Get matching catalogue information from Excel ####

  catalogue_row <- catalogue %>%
    filter(
      .data$matrix == !!matrix
    ) %>%
    slice(1)


  # Safety check ####

  if (nrow(catalogue_row) == 0) {

    message(
      "No Excel catalogue entry found for ",
      matrix,
      ". Skipping."
    )

    next
  }


  # Get time variable ####
  
  time_var <- unlist(
    data_portal$role$time[i]
  )
  
  time_series <- data_portal$dimension[[time_var]]$category$index[[i]]
  
  
  # Show progress ####
  
  message(
    "Processing ",
    matrix,
    ": ",
    data_portal$label[i]
  )

  # Fetch full dataset metadata ####

  json_data <- fetch_dataset(
    matrix,
    api_key,
    data_portal$label[i]
  )$result


  # Subject and product information still come from Data Portal ####

  subject_code <-
    json_data$extension$subject$code

  product_code <-
   json_data$extension$product$code


  # Clean table name ####

  name <- gsub(
    "\u2013",
    "-",
    data_portal$label[i],
    fixed = TRUE
  )


  if (
    name == "Life Expectancy at age 65"
  ) {

    name <-
      "Life Expectancy at Age 65"
  }


  if (
    name == "Births registered"
  ) {

    name <-
      "Births Registered"
  }


  # Add table metadata ####

  tables$tables[[matrix]] <- list(

    # Data Portal table name
    name = name,


    # Last update
    updated = as.Date(
      substr(
        data_portal$updated[i],
        1,
        10
      )
    ),


    # Data Portal dimensions/categories
    categories =
      json_data$dimension,


    # Statistics
    statistics =
      json_data$dimension$STATISTIC$category$label,


    # Time information
    time =
      time_var,

    time_series =
      time_series,


    # --------------------------------
    # WEBSITE NAVIGATION FROM EXCEL
    # --------------------------------

    theme =
      catalogue_row$theme,

    topic =
      catalogue_row$topic,


    # --------------------------------
    # DATA PORTAL PRODUCT INFORMATION
    # --------------------------------

    subject_code =
      subject_code,

    product =
      json_data$extension$product$value,

    product_code =
      product_code,

    # Number of observations
    rows =
      length(
        json_data$value
      )
  )
}


# Sort tables by matrix code ####

tables$tables <-
  tables$tables[
    order(
      names(
        tables$tables
      )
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