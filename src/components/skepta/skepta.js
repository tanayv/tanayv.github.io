import React from 'react';
import './skepta.css'

export const Skepta = ({title}) => {
    return(
        <div class="skepta">
            <div class="mid-hr"></div>
            <h1>{title}</h1>
            <div class="mid-hr"></div>
        </div>
    );
}

export default Skepta;