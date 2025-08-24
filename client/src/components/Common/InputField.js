import React, { useState, useEffect, useRef } from 'react';
import './InputField.css';

const InputField = ({
  type = 'text',
  name,
  value = '',
  onChange,
  placeholder = '',
  label = '',
  error = '',
  required = false,
  disabled = false,
  className = '',
  rows = 3,
  ...props
}) => {
  const [internalValue, setInternalValue] = useState(value);
  const inputRef = useRef(null);

  // Sync internal value with prop value
  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  const handleChange = (e) => {
    const newValue = e.target.value;
    console.log('InputField change:', name, newValue);
    
    setInternalValue(newValue);
    
    // Call parent onChange with proper event structure
    if (onChange) {
      const syntheticEvent = {
        ...e,
        target: {
          ...e.target,
          name: name,
          value: newValue
        }
      };
      onChange(syntheticEvent);
    }
  };

  const inputId = `input-${name}`;
  const InputComponent = type === 'textarea' ? 'textarea' : 'input';

  const inputProps = {
    id: inputId,
    name: name,
    value: internalValue,
    onChange: handleChange,
    placeholder: placeholder,
    disabled: disabled,
    required: required,
    ref: inputRef,
    className: `form-control ${error ? 'error' : ''} ${className}`,
    ...(type === 'textarea' ? { rows } : { type }),
    ...props
  };

  return (
    <div className="input-field-container">
      {label && (
        <label 
          htmlFor={inputId}
          className={`form-label ${required ? 'required' : ''}`}
        >
          {label}
        </label>
      )}
      
      <InputComponent {...inputProps} />
      
      {error && (
        <div className="error-message">
          <i className="fas fa-exclamation-circle"></i>
          {error}
        </div>
      )}
    </div>
  );
};

export default InputField;
