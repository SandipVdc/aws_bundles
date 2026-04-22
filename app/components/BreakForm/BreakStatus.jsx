// import React from 'react';
// import {
//   Card,
//   BlockStack,
//   Text,
//   Select,
//   TextField,
//   FormLayout,
//   InlineGrid
// } from '@shopify/polaris';

// export function BreakStatus({ 
//   status, 
//   setStatus, 
//   startDate, 
//   setStartDate, 
//   endDate, 
//   setEndDate,
//   startDateError,
//   endDateError,
//   error 
// }) {
//   const statusOptions = [
//     { label: 'Active', value: 'active' },
//     { label: 'Draft', value: 'draft' },
//     { label: 'Scheduled', value: 'scheduled' },
//     { label: 'Inactive', value: 'inactive' }
//   ];

//   return (
//     <Card>
//       <BlockStack gap="400">
//         <Text variant="headingMd" as="h3">
//           Break Status & Schedule
//         </Text>
        
//         <FormLayout>
//           <Select
//             label="Status"
//             options={statusOptions}
//             value={status}
//             onChange={setStatus}
//             helpText="Control when this break is visible to customers"
//           />
//           {(status?.toLowerCase()  === 'scheduled' || status?.toLowerCase()  === 'active') && (
//             <InlineGrid columns={2} gap="400">
//               <TextField
//                 label="Start Date"
//                 type="date"
//                 value={startDate}
//                 onChange={setStartDate}
//                 helpText="When the break becomes active"
//                 requiredIndicator
//                 error={startDateError}
//               />
              
//               <TextField
//                 label="End Date"
//                 type="date"
//                 value={endDate}
//                 onChange={setEndDate}
//                 helpText="When the break expires"
//                 requiredIndicator
//                 error={endDateError || error}
//               />
//             </InlineGrid>
//           )}
//         </FormLayout>
//       </BlockStack>
//     </Card>
//   );
// }
import React, { useState } from 'react';
import {
  Card,
  BlockStack,
  Text,
  Select,
  TextField,
  FormLayout,
  InlineGrid,
  Popover,
  DatePicker,
  Icon
} from '@shopify/polaris';
import { CalendarIcon } from '@shopify/polaris-icons';

// ✅ DatePickerField component add kiya
function DatePickerField({ label, value, onChange, helpText, error, requiredIndicator }) {
  const [popoverActive, setPopoverActive] = useState(false);
  const [{ month, year }, setDate] = useState({
    month: value ? new Date(value).getMonth() : new Date().getMonth(),
    year: value ? new Date(value).getFullYear() : new Date().getFullYear(),
  });

  const formatDisplay = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${mm}/${dd}/${yyyy}`;
  };

  const handleDateSelect = ({ start }) => {
    const yyyy = start.getFullYear();
    const mm = String(start.getMonth() + 1).padStart(2, '0');
    const dd = String(start.getDate()).padStart(2, '0');
    onChange(`${yyyy}-${mm}-${dd}`);
    setPopoverActive(false);
  };

  const selectedDate = value ? new Date(value + 'T00:00:00') : null;

  return (
    <Popover
      active={popoverActive}
      activator={
        <TextField
          label={label}
          value={formatDisplay(value)}
          onFocus={() => setPopoverActive(true)}
          helpText={helpText}
          error={error}
          placeholder="MM/DD/YYYY"
          autoComplete="off"
          suffix={<Icon source={CalendarIcon} />}
          readOnly
          requiredIndicator={requiredIndicator}
        />
      }
      onClose={() => setPopoverActive(false)}
    >
      <Popover.Pane>
        <div style={{ padding: '16px' }}>
          <DatePicker
            month={month}
            year={year}
            onChange={handleDateSelect}
            onMonthChange={(m, y) => setDate({ month: m, year: y })}
            selected={selectedDate ? { start: selectedDate, end: selectedDate } : undefined}
          />
        </div>
      </Popover.Pane>
    </Popover>
  );
}

export function BreakStatus({ 
  status, 
  setStatus, 
  startDate, 
  setStartDate, 
  endDate, 
  setEndDate,
  startDateError,
  endDateError,
  error 
}) {
  const statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Draft', value: 'draft' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Inactive', value: 'inactive' }
  ];

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Break Status & Schedule
        </Text>
        
        <FormLayout>
          <Select
            label="Status"
            options={statusOptions}
            value={status}
            onChange={setStatus}
            helpText="Control when this break is visible to customers"
          />
          {(status?.toLowerCase() === 'scheduled' || status?.toLowerCase() === 'active') && (
            <InlineGrid columns={2} gap="400">
              {/* ✅ TextField ki jagah DatePickerField */}
              <div style={{ cursor: 'pointer' }}>
              <DatePickerField
                label="Start Date"
                value={startDate}
                onChange={setStartDate}
                
                helpText="When the break becomes active"
                requiredIndicator
                error={startDateError}
              />
              </div>
              <div style={{ cursor: 'pointer' }}>
              <DatePickerField
                label="End Date"
                value={endDate}
                onChange={setEndDate}
                helpText="When the break expires"
                requiredIndicator
                error={endDateError || error}
              />
              </div>
            </InlineGrid>
          )}
        </FormLayout>
      </BlockStack>
    </Card>
  );
}